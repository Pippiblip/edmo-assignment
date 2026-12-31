**Did AI write this?**

Yes, I used a coding agent, Used Gemini Neon and Github Copilot, but I didn't just prompt and hope. Here's how I kept the quality in check.

**1. Built it in parts**

- Database and Prisma schema
- Compliance engine, generators and API routes
- State-machine locks and tests
- UI and multi-turn chat

Between sessions I kept a Markdown note with finished files, schema contracts, what was left and known risks. This helped the agent stay on track and not make duplicate files.

**2. Kept changes small**

I used the `ponytail` skill. It pushed the agent to:
- make the smallest change that works
- reuse what was already there (like `BriefForm` for editing briefs)
- skip extra wrappers
- tell me what it skipped and what was still risky

**3. Reviewed it hard**

Before finishing each part, I ran `thermo-nuclear-code-quality-review` to find bloated files, messy if-else logic, leaky abstractions and missed edge cases. I fixed them before moving on.


**4. Debugged the tricky parts**

- The chat forgot what was said in Turn 1
- An offline regex read "4th Jan" as a program name and overrode Groq's follow-up questions
- API field names didn't match (`channels` vs `channelOptions`, and how `logs` was unpacked)

I traced these using DevTools and stack traces, stayed in charge of the API contracts, and used the agent for small fixes that I checked.
