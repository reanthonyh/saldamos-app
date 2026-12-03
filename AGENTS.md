Instructions from: /home/anthonyhf/Projects/saldamos/AGENTS.md

# Project Description

This codebase is a modern expense-splitting application built with **React** and **Vite**, using **TypeScript**. Package management supports **Bun, pnpm, or npm**.

The architecture adheres to **Clean Architecture**, separating business logic from infrastructure concerns.

**Backend Communication:** The application communicates with backend logic exclusively through **Supabase Edge Functions** (used for financial logic isolation). These functions handle critical tasks like expense validation, share calculation, and balance settlement, ensuring monetary values are always stored as **integer cents**.
