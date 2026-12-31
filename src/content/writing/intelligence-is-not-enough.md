---
title: "Intelligence is not enough"
date: "2026-12-31"
related:
  - managing-in-the-age-of-agentic-workforces
  - outside-the-distribution
  - organizational-ooda-loops
---

I wanted to know how much more work a team of AI agents could get right if I let them compare notes.

So I made up a shipping company.

One *delivery* is a puzzle. Four packages travel through two sorting depots. I give an AI dispatcher the rules for how each depot moves packages around and ask which bin each package ends up in. Miss one bin and the whole delivery counts as wrong.

I picked this job because I could check every answer and the dispatchers had a reason to talk. You and I have different packages going through the same depot. If you draw a map of the sorting lanes, I can use it for all twelve of my deliveries. One mistake on your map can also screw up my entire shift.

I ran the same 192 deliveries with and without a shared message board. Then I repeated both versions with one model, GPT-6.2 Sol, to see if the benefit of sharing notes held up.

**With the board**, the dispatchers got 127 deliveries right the first time and 125 the second.

How many deliveries do you think went from right to wrong, or the other way around?

<figure data-cb="repeat">
<div class="cb-live">Of 192 deliveries, 80 passed twice, 20 failed twice, 47 passed only the first time and 45 passed only the second.</div>
<figcaption>01 &nbsp; Four routes, four dispatchers per route, twelve deliveries each. Each square tracks the same delivery across both runs.</figcaption>
</figure>

If I ran the shipping company, I'd look at those two totals and call that pretty consistent. If you were waiting for your package, you might have a different opinion.

Every other week at Canva, my leads and I would sit through [fifteen 15-minute project check-ins](https://mili.dev/writing/organizational-ooda-loops/) back to back. A day ahead of time, each team would fill out a doc with their progress, plans and blockers. We'd read all fifteen and write down what we wanted to talk about.

Imagine that what you learn in meeting three changes the advice you give in meeting eleven. Where would you look for the value of meeting three?

There's a funny thing about hiring somebody who makes the rest of the team better. A lot of the evidence that you made a good hire shows up in other people's work.

Last year, after spending some time with subagents in Claude Code, I wrote about [managing an agentic workforce](https://mili.dev/writing/managing-in-the-age-of-agentic-workforces/). One of the questions I left open was when to hire another agent. With my little shipping company I could finally run the experiment.

## I tried to build a benchmark

I called it CoordinationBench. My first experiment was about headcount. If I double the number of agents and double the work, does each agent get more done?

In an early experiment, GPT-6.2 Sol got 90 deliveries right working alone, 123 in pairs and 115 in teams of four. I was pretty excited about pairs until I looked at where the extra 33 deliveries came from. **32 came from a single route.** Across the other three, the score went from 74 to 75.

The workers could also inspect other people's queues and submit answers for them. I'd let several things change at once. I wanted to know what a teammate's *note* was worth.

## Fork the shift

Picture four dispatchers. Each sees their own twelve deliveries and the first depot, then writes a private memo and a short post they can share with their colleagues. Nobody has seen the second depot yet.

In software I can do something I couldn’t do as a manager. I can fork the shift, right down to the last word in everybody’s notes.

<figure data-cb="fork">
<div class="cb-live">Four workers prepare once. Each gets the same files, assignments and personal notes in two separate final calls. One call also receives up to three peer posts.</div>
<figcaption>02 &nbsp; One route, four preparations, eight final calls. A worker can only submit its own deliveries. Nobody gets feedback.</figcaption>
</figure>

In both versions, everybody gets both depots, their own notes and the same twelve assignments. In one copy I let everybody read each other's posts. That's the only change to what they see.

Both groups get a fresh shot at the answer, so a delivery can change even if the post is useless. I can measure how the two groups did. I can't read a single changed answer and tell you what caused it.

I ran this across 14 models, using one Python program to talk to the APIs. No coding agent, shell or extra tools. Everybody on a team was a copy of the same model. I wanted to hold the work environment still long enough to see what moved.

## Who would you hire?

<figure data-cb="rank">
<div class="cb-live">Opus got 192 right both ways. Sol went from 58 to 127, passing Astra, which went from 72 to 101. DeepSeek Flash went from 145 to 163.</div>
<figcaption>03 &nbsp; Four routes, 192 deliveries per condition. Prices include preparation and the final answer per 100 assigned deliveries. A frontier model has no cheaper or equally priced rival that beats it, and no cheaper tie.</figcaption>
</figure>

GPT-6.3 Astra beat Sol by 14 deliveries in private. With the board, Sol beat Astra by 26. If I'd picked the winner of the individual evaluation and staffed a team with it, I'd have picked the wrong team on that run.

The price comparison surprised me too. With notes, DeepSeek V4.1 Flash got 163 right at about 19 cents per hundred assignments. Claude Opus 5.6 got all 192 right at about $4 per hundred. Whether those last 29 deliveries are worth paying for depends a lot on what's in the boxes.

There’s a much bigger issue with the bottom of this chart. Five systems never delivered a single post to a teammate. For those workers the two final prompts were identical. Four systems used up the entire output allowance on every call without returning visible text. A fifth returned text that rarely fit the requested format. A zero is a real result for somebody deploying this setup. It's a lousy way to tell how well a model reads.

## Three ways to move a score

<figure data-cb="change">
<div class="cb-live">Gemini Neon gained 69 and lost six. Of the gains, 59 started as blanks. Sonnet gained twelve and lost twelve. DeepSeek Flash gained 30 and lost twelve.</div>
<figcaption>04 &nbsp; Every changed delivery counts once. A blank means the grader received no usable answer for that delivery. All 192 remain in the denominator.</figcaption>
</figure>

Gemini 4 Neon went from 50% to almost 83%. Of the 69 deliveries it gained, **59 had been blank**. On the 120 deliveries it answered both times it got 96 right in private and 100 right with notes.

DeepSeek Flash did almost the reverse. It answered twelve *fewer* deliveries with notes and still got eighteen more right. And Claude Sonnet finished with exactly 180 both ways. One worker gained all twelve deliveries on its route. Another lost all twelve on a different route.

If I were managing the team, I'd want to know which of those things had happened before I changed anything. For Neon I'd try giving a worker more time on its own. For Sonnet I'd start by looking for the one calculation that could take out a whole queue. You can see how quickly a leaderboard turns into a debugging problem.

## The case for hiring the same person twice

Here's the part I keep coming back to. On the first run with notes, there were 94 deliveries where only one of Sol and Astra got the answer right. It would be tempting to put one of each on a team. Look how complementary they are.

**Sol disagreed with itself on 92.** That's the answer to the question at the top. The second team missed 47 deliveries the first got right and got 45 right that the first missed.

I reran both turns for Sol on exactly the same work. Its score with notes barely moved. Its private score jumped from 58 to 94. The measured benefit of the board shrank from 69 extra deliveries to 31. Almost the entire difference came from the side of the experiment where nobody could read a teammate's post.

<figure data-cb="routes">
<div class="cb-live">Sol’s net gains by route were +30, −3, +12 and +30. On repeat they were +4, +31, −26 and +22.</div>
<figcaption>05 &nbsp; Each line connects private work to work with notes on the same 48 deliveries. Both rounds of model output were sampled again in the repeat.</figcaption>
</figure>

On the third route alone, a gain of twelve became a loss of 26. That accounts for the entire 38-delivery swing. The changes on the other three routes canceled out.

Then I tried a little exercise. How much of the turnover could I have seen if the only thing I had was a manager's weekly report?

If the report says 127 and 125, as few as two deliveries could have changed. All 125 successes could be repeats. Ask the four route leads for their numbers and the minimum jumps to 56.

<figure data-cb="bounds">
<div class="cb-live">Minimum changes implied by each level of reporting. Team total, 2. Route totals, 56. Worker totals, 86. Individual deliveries, 92.</div>
<figcaption>06 &nbsp; The same two runs with notes, summarized four ways. Within each group, subtract the smaller score from the larger. Add up the differences.</figcaption>
</figure>

By the time I had the sixteen individual scorecards, **86 of the 92 changes were already accounted for.** One worker went from twelve right to zero. Two others went from zero to twelve. In fifteen of the sixteen queues, the worker got either all twelve right or all twelve wrong on at least one run.

If you keep each worker's two scores and shuffle which deliveries they got right the second time, you'd expect 89 changes on average. The surprise for me was how much of the apparent stability of the team came from adding together people whose results were moving in opposite directions.

That changes the comparison I'd run before paying for a second model. I'd give the first model another shot at the same job and see how much extra ground it covers. Then I'd ask who can tell which answer to keep. In a delivery simulation I have an answer key. In most of the work I care about, choosing between two plausible answers is a good chunk of the job.

## What I got wrong about difficulty

I wanted a benchmark a frontier model would get right about half the time. That would leave plenty of room for a teammate to help or hurt. Opus got every delivery right.

So I had it patch three Python files, reconcile contradictory research reports, restate financial accounts and schedule a launch. I added signed amendments that could override each other. You could withdraw an amendment. You could withdraw the withdrawal.

Opus got 60 of 64 fresh projects right.

In a separate test I closed the archive before revealing the assignment. I told the worker up front that it would have to live with its notes. It got 69 of 80 right. Seven of the eleven misses were confined to the list of source documents. **It did the underlying work correctly 76 times.**

I was making a more elaborate test of what one very good employee could do with access to everybody's files. I still hadn't given that employee much of a reason to talk to anybody.

So on eight new projects I dealt the records out like cards.

<figure data-cb="evidence">
<div class="cb-live">With complete records the private and shared scores were both 31/32. With divided records the score went from zero to five. All five gains were in launch planning.</div>
<figcaption>07 &nbsp; Two projects per field, four decisions per project. Each owner saw a different quarter of the records in the divided condition. Every shared decision received three posts.</figcaption>
</figure>

On the two launch projects the team went from zero to five correct decisions out of eight. On the other six projects, zero to zero.

The workers had 600 characters each to tell their colleagues what mattered, before they knew what their colleagues would need. The launch files also had fewer amendments. I'd like to give the team one more turn and let somebody ask a question. Think how much easier it is to answer “Can legal review this on Thursday?” than to anticipate every way somebody might use your calendar.

I didn't get the benchmark I wanted. I did get a much better question.

## Whose work gets better when you show up?

I'd look for the value of meeting three in what the team from meeting eleven shipped.

In [High Output Management](https://www.penguinrandomhouse.com/books/72467/high-output-management-by-andrew-s-grove-former-chairman-and-ceo-of-intel/), Andy Grove counts the output of the teams a manager influences alongside the output of the team they supervise. I keep thinking about what that would look like on a model card.

Take somebody who finds an error in a shared spreadsheet before anyone builds a plan around it. If you measure the number of plans that person ships, you miss most of what they did. If you credit them with every plan that uses the spreadsheet, you give them way too much credit.

I'd measure what happens to **everybody else's work when they get access to that person's contribution**. Count the additional work they finish correctly. Subtract the work they get wrong that they previously got right. Price the time and compute it took the team to produce, read and check the contribution. Keep the person's own output alongside that number.

That’s the experiment I want to run next. Put the writers down one side of a table and the readers across the top. Give the same saved note to several different readers. Give the same reader notes from several different writers. Include a verified note, a plausible wrong one and another try with no note at all.

A row would tell me who makes other people better. A column would tell me who can put somebody else's work to use. The wrong note would tell me who knows when to push back. So far I've only tried teams of the same model, a small part of the diagonal.

**Individual intelligence and the ability to improve a team's output deserve separate evaluations.** My bet is that as more models clear the bar for doing a job on their own, some of the most consequential decisions we'll make about AI will sound familiar to anybody who's managed people.

Who needs to know about this? When do they need to know it? And who would I trust to catch the mistake before the whole team runs with it?

---

<details class="cb-methods">
<summary>How I ran the experiment</summary>
<p>I built CoordinationBench with OpenAI Codex, which helped implement the harness, run the experiments, analyze the results and draft this essay. The benchmark workers received a single user message per API request. They had no access to Codex. OpenAI and Anthropic ran directly. Other models used fixed OpenRouter hosts, with Google’s Helium split across direct and Google AI Studio routes after quota limits. Both finals for any given worker used the same transport.</p>
<p>The primary study has four independent routes. I knew the initial OpenAI results before extending the study to the other models. Each route has four owners with twelve deliveries apiece. Sixteen common preparations and 32 separately sampled finals make 48 calls per model, 672 across 14 systems. The limit was 49,152 output tokens per call at requested high effort. Token accounting varies across providers. The runner kept the first 1,200 characters of each memo and 600 of each post. Only four systems completed every ticket with valid turns and no cutoffs in both conditions. The primary study cost an estimated $149.46 at the recorded rates.</p>
<p>Each route shares calculations and each queue shares a reply. There are far fewer independent observations than deliveries. I show all four routes and report descriptive counts. The Sol repeat reused the tasks and regenerated both turns. Its 48 calls are separate from the primary ranking. The opening comparison and shuffle calculation are retrospective. Given x and y successes in a queue of twelve, the expected overlap after a uniform shuffle is xy/12. The expected number that change is x + y − 2xy/12. Summing across queues gives 89. The shuffle shows how much turnover to expect from the queue totals alone.</p>
<p>Of Sol’s 82 original gains, 14 gained again, 18 reversed, 28 passed both ways and 22 failed both ways. Only 36 were still wrong in private on the repeat, so only those 36 could improve again. The first Sol sample and Astra had different pass rates. Their disagreement count alone cannot tell us how useful a mixed team would be. The subset Gemini answered both times is selected after the experiment. We retain blanks in the headline scores.</p>
<p>The earlier team-size test used different tasks and allowed inspections and delegation. The Opus studies used fresh samples and separately frozen difficulty levels. The open and closed archives had different files, instructions and sizes, so subtracting their scores would mix several changes. The divided-record pilot used the same projects and requests across evidence settings. With only a quarter of the records the answer may be unknowable. Within each setting we held preparation fixed. One of the five launch gains had been blank and three had failed format checks.</p>
</details>

<details class="cb-methods">
<summary>Research that informed this question</summary>
<p><a href="https://arxiv.org/abs/2406.12045">τ-bench</a> measures how reliably an agent can repeat a success. <a href="https://arxiv.org/abs/2601.13295">CooperBench</a> asks two coding agents to ship features that can conflict. <a href="https://arxiv.org/abs/2512.08296">Kim and colleagues</a> show why the organization of a team has to fit the task.</p>
<p>The closest parallel is <a href="https://arxiv.org/abs/2611.02633">Wu and colleagues’ Collaborative Intelligence Benchmark</a>. They test teamwork on tasks a model has already shown it can solve alone with full information. I kept every assignment in the denominator and measured what changed on the same worker’s queue when it received other workers’ notes.</p>
</details>

[Explore the full scorecard](/data/coordination/scorecard.html) · [Individual outcomes](/data/coordination/outcomes.csv) · [Data, code and study plans](/data/coordination/research.zip) · [Markdown](/data/coordination/essay.md)

<link rel="stylesheet" href="/data/coordination/figures.css">
<script type="module" src="/data/coordination/figures.js"></script>
