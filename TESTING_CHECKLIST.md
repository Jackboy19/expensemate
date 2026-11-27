# ExpenseMate Testing & Verification Checklist

## Automated Tests (`npm test`)
- [x] `tests/usn.test.js` — Case/space normalization, multi-institution USN formats, synthetic auth identifier mapping, password strength scoring.
- [x] `tests/currency.test.js` — Integer paise conversions and Indian number formatting (`₹1,23,456`, `₹333.34`).
- [x] `tests/splitCalculator.test.js` — Equal split remainder distribution (₹1,000 / 3 = ₹333.34 + ₹333.33 + ₹333.33), unequal split validation, percentage split Hamilton rounding.
- [x] `tests/balanceEngine.test.js` — Net balance formula, zero-sum check, former member history retention, reversed settlement exclusion, minimal cash-flow suggestions.
- [x] `tests/authPages.test.jsx` — Verifies zero email inputs exist in Login & Register pages and show/hide password toggle works.

---

## End-to-End Integration & Manual QA Checklist (Against Live Supabase)

### Authentication
- [ ] Register a new user with Full Name, USN, Password, Confirm Password (verify no email field exists).
- [ ] Attempt to register again with the same USN in lowercase or with spaces (e.g., `1by24 ai 049`) → rejected cleanly.
- [ ] Login with valid USN and password → redirects to `/dashboard` with `Welcome back, [Name]!`.
- [ ] Login with wrong password → shows clear error; 5 failures trigger cooldown timer.
- [ ] Refresh `/dashboard` → session persists without logout.
- [ ] Update profile name / avatar color and change password in `/profile`.
- [ ] Logout → clears session and redirects to `/login`.

### Groups & Membership
- [ ] Create group → creator becomes owner & first member; invite code `EXM-XXXXXX` is displayed with Copy & Share.
- [ ] Log in as User B in another browser/incognito → click **Join Group**, verify code preview, confirm join, verify User B appears in group.
- [ ] Enter invalid invite code → rejected with error.
- [ ] Attempt to join the same group again → prevented.
- [ ] Owner removes member → confirmation explains historical records & outstanding balance; former member keeps past splits intact.
- [ ] Former member rejoins using valid invite code → membership reactivated cleanly.
- [ ] Owner transfers ownership to active member → owner loses `Manage Group` tab; new owner gains it.
- [ ] Non-owner leaves group → confirmation explains balance & preserves history; owner cannot leave until transferring ownership.
- [ ] Owner deletes group (typed name confirmation) → group and all related records deleted cleanly.

### Expenses, Balances & Settlements
- [ ] Add expense with Equal, Unequal, and Percentage splits (verify ₹1,000 among 3 splits into ₹333.34, ₹333.33, ₹333.33).
- [ ] Edit and delete expense; attach receipt image; post expense comment; export CSV; open Print report.
- [ ] Verify Balances tab shows clear `YOU PAY` / `YOU GET` / `SETTLED` labels, zero-sum ledger check, and optimized payment suggestions.
- [ ] Record settlement payment from suggestion → balances update immediately.
- [ ] Attempt overpayment → requires explicit confirmation checkbox.
- [ ] Reverse settlement with reason → marked Reversed in history (never silently deleted) and balances restore accurately.

### Security (RLS)
- [ ] Authenticated user cannot query another group they do not belong to.
- [ ] Non-owner cannot call `regenerate_invite_code`, `remove_group_member`, `transfer_group_ownership`, `update_group_details`, or delete the group.
- [ ] `service_role` key is absent from `src/` and `dist/` bundles.
