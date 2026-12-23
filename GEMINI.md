# Bright project instructions

Work in the existing local checkout at `D:\Bright car`. Preserve untracked work. The initial Git commit only contains README.md. Never clean, reset or replace the project to start a task.

For project implementation or resumption, read `Bright-Antigravity.md` first. It maps the original brief, design references, current code and the latest dispatch decision. Inspect the current files and any progress report before taking its dated inventory as current. Give Dev a short plan and progress in Hinglish. Use English for code and UI.

Keep the customer app in `frontend/`, existing Admin in `Admin/`, worker app in `Worker/`, and shared FastAPI service in `backend/`. One PostgreSQL database supplies all panels. For dispatch, one shared round goes to eligible nearby workers. The first valid acceptance committed by PostgreSQL wins. Completion requires a checklist. Only Admin confirms collections.

Keep recordings and the mobile board private design references. Use synthetic records for testing. Never paste secrets into reports or chat. Report only observed results and distinguish local checks from cloud verification.
