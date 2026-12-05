# Business Rules

## ❓ 1. Problem
Who can create, delete, or manage expenses, and what happens if a person gets sick, leaves the trip, loses their phone, or it gets stolen. Participants are named within the group, and the creator appears as the leader. However, the MVP has no login: a person's name does not prove their identity. Having the code allows entry and normal operations, while leadership only defines administrative permissions.

## 🛑 2. MVP Limitation
Without login, the system cannot authenticate any person or guarantee who performed an action. The group code allows entry and shared permissions to operate expenses.
The name selected as creator or payer is a reference to the participant, not a credential. Therefore:
- Any participant can register expenses.
- Any participant can delete them.
- Only the leader can regenerate the code or delegate leadership.
- The leader cannot prevent others from participating in expenses.

## 💰 3. Expense Management

### Shared Operations (Any participant with code can)
- Create expenses.
- Select the payer and people included in the split.
- Delete any existing expense.
*Confirmation before deletion:* "Delete this expense? Balances will be recalculated."
*Control:* Shared freedom is controlled by visible confirmation, not individual privileges (All deletions require confirmation, logging is visible, etc.).
These rules ensure the group operates even if the leader is unavailable.

### Administrative Operations (Leader only)
- Regenerate the group code.
- Delegate leadership to another participant.
- Cancel an unaccepted delegation.
Other participants cannot change the code or group administration.

## 🚨 4. Edge Cases & Solutions
| Case | Solution | Key Constraint |
| :--- | :--- | :--- |
| **Leader absent/lost phone** | Group continues operating; participants can manage expenses. | Delegation must happen *before* access is lost. |
| **Code leaked** | Leader regenerates code; old code is invalidated upon new entry. | Every operation re-validates the **current group code** (not just the registration code). |
| **Wrong data** | Preview confirmation; incorrect data can be deleted/re-registered. | Expense must be $\text{amount} > 0$ and have $\ge 1$ participant (See `docs/overview.md` Section 2). |
| **Simultaneous Actions** | All writes pass through a central operation validating code/expense. | Ensures data integrity across concurrent operations. |

*Regeneration Integrity:* Only the leader has admin rights; regeneration invalidates old code; interface hides new code until permission is granted.

## 🎯 5. Decision (MVP Model)
A mixed model is adopted: **Shared operational access** (create/delete) $\land$ **Centralized administrative access** (leader only).
*Key takeaway: Name is visible data, **not** authenticated identity.*
Future versions will add login/email recovery.

## 📈 6. Impact & Implementation Details
- **Affected Screens:** `screens.md` (Home, Group Header, Add Expense, Expenses, Balances/Settle).
- **API:** `add-expense` receives creator/payer/amount/participants. Delete requires group membership within a transaction.
- **Tests:** Verify shared/admin permissions, zero balance sum, and $\le n-1$ transfers upon deletion.

**🔗 Links:**
- **Scope Plan:** See `docs/overview.md` for timeline and feature list.
- **Admin/Role Definition:** Leader is the initial creator (defined in `docs/overview.md` Task T4).

***
**Actionable Next Step:** Use the tests in Section 6 to validate the T3 (`add-expense`) and T6 (`settle-group`) implementations defined in `docs/overview.md` for robust functionality.
