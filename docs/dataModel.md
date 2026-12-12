Diagram ER

```mermaid
erDiagram
    groups {
        uuid id PK
        text code UK "código corto en la URL"
        text name
        timestamptz created_at
    }

    participants {
        uuid id PK
        uuid group_id FK
        text name
        timestamptz created_at
    }

    expenses {
        uuid id PK
        uuid group_id FK
        uuid paid_by FK "participants.id"
        text description
        int amount_cents "CHECK amount_cents > 0"
        date expense_date
        timestamptz created_at
    }

    expense_shares {
        uuid expense_id PK, FK
        uuid participant_id PK, FK
        int share_cents "CHECK share_cents >= 0"
    }

    settlements {
        uuid id PK
        uuid group_id FK
        uuid from_participant_id FK "quien paga"
        uuid to_participant_id FK "quien recibe"
        int amount_cents "CHECK amount_cents > 0"
        timestamptz created_at
    }

    groups ||--o{ participants : "has"
    groups ||--o{ expenses : "has"
    groups ||--o{ settlements : "has"
    participants ||--o{ expenses : "pays"
    expenses ||--|{ expense_shares : "divides on"
    participants ||--o{ expense_shares : "consume"
    participants ||--o{ settlements : "sent"
    participants ||--o{ settlements : "receives"
```
