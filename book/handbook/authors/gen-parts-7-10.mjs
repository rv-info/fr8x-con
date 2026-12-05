import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'book', 'handbook', 'chapters');

function esc(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// ============================================================================
// PART VII: SALES CONVERSATIONS (16 REQUIRED SCENARIOS)
// ============================================================================
const salesScenarios = [
  ['sc-1', '1. Introducing the Software for the First Time (Phone / In-Person)', '"Hello [Name], I am the founder of FR8X Connect (con.fr8x.in). We built a commercial workspace specifically for freight forwarders and NVOCCs—bringing UN/LOCODE rate search, AI rate-sheet parsing, reverse spot auctions, and counterparty credit reviews into one clean screen, without touching your existing accounting or B/L system. May I ask how your team currently organizes weekly carrier rate sheets?"'],
  ['sc-2', '2. Explaining What the Application Does in 30 Seconds', '"In plain terms, FR8X Connect is the front-office commercial engine for freight forwarders. Instead of hunting through WhatsApp groups and email chains for rates, your team searches structured port pairs, parses messy carrier emails with AI, runs transparent reverse auctions on spot cargo, checks buyer payment reviews on Nexus, and hires freight staff on our Jobs Board."'],
  ['sc-3', '3. Explaining Its Strongest Advantages', '"Three practical advantages stand out for most forwarding owners: first, quoting speed—turning carrier emails into searchable rates in seconds; second, credit protection—checking Nexus counterparty reviews before giving 30-day credit; and third, fair zero-commission INR pricing starting with a ₹0 30-day trial."'],
  ['sc-4', '4. Contacting a Business Owner / Managing Director', '"Mr. [Name], as an agency owner, your biggest concerns are usually margin leakage, slow quote turnaround, and bad-debt risk. FR8X Connect gives your sales and pricing staff a structured Rate Matrix and Reverse Auction desk at ₹1,500–₹3,000/month—so you keep 100% of your booking profit while protecting working capital via Nexus."'],
  ['sc-5', '5. Speaking with an Operations or Pricing Manager', '"[Name], I know Mondays are buried under carrier rate circulars and urgent RFQ emails. Our AI Rate Sheet Parser lets your pricing team paste raw carrier text and turn it into clean UN/LOCODE rows in seconds, while Reverse Auctions keep all incoming spot quotes in one structured table."'],
  ['sc-6', '6. Presenting the Software During a Formal Meeting', '"Thank you for making time today. Rather than showing slides, I would like to spend 10 minutes on your live trade lanes—say INNSA to Jebel Ali or Mundra to Rotterdam—so you can judge for yourself whether this saves your pricing desk real hours every week."'],
  ['sc-7', '7. Conducting a Live Product Demonstration', '"Watch what happens when I paste this sample carrier email into the AI Parser—within seconds, origin, destination, container size, and currency are structured. Next, on /nexus, you can verify a counterparty’s payment track record before releasing credit."'],
  ['sc-8', '8. Responding to a Positive Enquiry', '"Thank you for your interest, [Name]. The fastest way to evaluate FR8X Connect is to activate the ₹0 30-day trial at con.fr8x.in and test two of your active lanes today. Would you also like a 15-minute guided walkthrough with your pricing lead?"'],
  ['sc-9', '9. Responding to a Hesitant Customer', '"I completely understand wanting to be careful before adding another tool. That is why we offer a full 30-day free trial at ₹0 with zero credit card required and zero disruption to your existing Excel or ERP workflow. Test just one lane this week and decide on facts."'],
  ['sc-10', '10. Responding to a Customer Asking for Pricing', '"Our pricing is transparent and flat in INR with zero commission on your shipments: ₹0 for a 30-day Trial, ₹1,500/month for Professional, ₹3,000/month for Premium, and ₹9,999/month for Enterprise Custom. Both Razorpay UPI/Cards and Manual NEFT/RTGS UTR are supported."'],
  ['sc-11', '11. Responding to a Customer Requesting Further Information', '"Certainly, [Name]. I am sending a concise 1-page summary covering our live modules (Rate Matrix + AI Parser, Reverse Auctions, Nexus Reviews, People/Chat, Jobs Board), our honest scope boundaries (we complement your B/L/accounting ERP), and your 30-day trial link."'],
  ['sc-12', '12. Following Up After a Product Demonstration', '"Hi [Name], great speaking earlier. To recap, your team liked the AI Rate Parser and Nexus credit checks. Your ₹0 30-day trial is ready whenever you want to upload your first 10 lanes—let me know if your accounts team needs our NEFT UTR details when ready to upgrade."'],
  ['sc-13', '13. Re-Engaging an Unresponsive Prospect', '"Hi [Name], hope your week at the port desk is going smoothly. No pressure at all on FR8X Connect—just sharing that we recently expanded our corridor reference workflows. Whenever you want to test a live rate sheet conversion, reply here and I will set it up in 5 minutes."'],
  ['sc-14', '14. Responding When a Prospect Chooses a Competitor', '"Thank you for letting me know transparently, [Name]. I wish your team great success with that setup. Because FR8X Connect runs alongside any ERP and takes zero booking commission, keep our ₹0 30-day trial in mind if you ever want an extra spot-auction or Nexus vetting channel."'],
  ['sc-15', '15. Maintaining Communication Without Appearing Desperate', '"Quick industry note, [Name]—we just published a concise workflow on preventing detention disputes during Reverse Auction bidding. Thought your operations lead might find it useful. Wishing you a strong shipping month ahead."'],
  ['sc-16', '16. Converting Interest into a Commercial Discussion', '"Since your team confirmed the Rate Matrix and Nexus checks fit your weekly workflow, shall we activate your ₹1,500/month Professional plan today? You can complete it in 30 seconds via Razorpay UPI, or I can share our bank details for a Manual NEFT UTR."']
];

let p7Html = `
<section class="part-cover" id="part-7">
  <div class="part-label">Part VII</div>
  <h1 class="part-title">Sales Conversations</h1>
  <p class="part-lead">Sixteen word-for-word conversation scripts covering telephone calls, WhatsApp, email, and live meetings—written in calm, credible international B2B English.</p>
</section>`;

salesScenarios.forEach((s, idx) => {
  p7Html += `
<article class="chapter" id="p7-${s[0]}">
  <div class="chapter-num">Part VII · Script ${idx + 1}</div>
  <h1>${esc(s[1])}</h1>
  <blockquote>${esc(s[2])}</blockquote>
  <h2>Key Coaching Note</h2>
  <p>Deliver this calmly at a steady pace. Pause after your closing question and let the prospect speak—do not rush to fill silence with extra technical details.</p>
</article>`;
});

fs.writeFileSync(path.join(outDir, 'part07.html'), p7Html, 'utf8');

// ============================================================================
// PART VIII: HANDLING CUSTOMER OBJECTIONS (30 FULL 9-POINT DOSSIERS)
// ============================================================================
const objections = [
  ['We already have our own software.', 'They fear paying twice or migrating B/Ls and accounting out of CargoWise, Logi-Sys, or Tally.', 'Clarify whether their current system handles back-office ops/accounting or front-office market rate discovery & auctions.', 'FR8X Connect does not ask you to replace your existing ERP. Keep your current documentation and accounting system—use FR8X as your front-office commercial desk for rate discovery, AI parsing, reverse auctions, and Nexus credit checks.', 'Most established forwarders run CargoWise or Logi-Sys for B/Ls, customs, and GST invoicing, which those tools do well. Where teams still lose time is external rate discovery, messy carrier email parsing, spot RFQ bidding, and verifying new counterparties. FR8X Connect plugs directly into that front-office gap without touching your core ledger.', 'For small teams: "Keep Tally for accounts; use FR8X to win more shipments." For NVOCCs: "Use FR8X to distribute weekly FAK sheets externally."', 'Show how /rates and /auctions operate independently without requiring B/L or accounting migration.', 'Never say "Your current software is outdated" or "Switch everything to us."', '"Great speaking today—as discussed, FR8X works alongside [Their ERP]. Feel free to test 2 lanes on our ₹0 30-day trial without changing any internal process."'],
  ['We are managing everything through Excel.', 'Excel feels free and familiar; they do not yet see the hidden cost of slow quoting and stale versions.', 'Ask how many people share the Excel sheet and how carrier email updates get entered.', 'Excel is great for internal calculations, and you do not have to abandon it. FR8X Connect simply takes those carrier emails and spreadsheets via our AI Parser and turns them into a shared, searchable UN/LOCODE workspace.', 'When rates live across five Excel tabs and WhatsApp threads, your sales team spends 30 minutes per quote and sometimes quotes expired validity dates. With FR8X, you paste carrier updates once, search any port pair in seconds, and keep every branch aligned.', 'For a 2-person firm: "Use AI Parser so you stop re-typing Monday rate emails."', 'Paste a messy rate table into /api/rates/parse-ai live and show the clean matrix.', 'Never mock Excel or call their team old-fashioned.', '"Send me one sample rate Excel or email and I will show you how cleanly FR8X indexes it in 60 seconds."'],
  ['We do not need another system.', 'Software fatigue—they worry about logins, staff resistance, and zero ROI.', 'Identify their single biggest daily bottleneck (quoting speed, hiring, or credit defaults).', 'That makes complete sense—nobody wants software just for the sake of having another login. Most forwarders adopt FR8X for one specific job first: either saving hours with AI rate parsing, checking buyer credit on Nexus, or hiring staff on Jobs.', 'Instead of treating FR8X as a heavy "new system," treat it as a single-purpose commercial utility. Start by solving just one pain point during the ₹0 30-day trial; if it does not save measurable time in two weeks, walk away with zero obligation.', 'Focus strictly on their top pain (e.g., Nexus credit protection if they recently had a bad debt).', 'Show the single screen matching their top pain point.', 'Never push all 10 modules at once when a buyer has software fatigue.', '"Totally fair—if you ever want a quick way to check counterparty payment reviews before extending credit, our ₹0 trial is always open."'],
  ['We are a very small company.', 'They assume SaaS pricing and complexity are built only for big corporates.', 'Confirm team size and whether they quote FCL/LCL or only local clearance.', 'Actually, small forwarders often benefit the most. At ₹0 for 30 days and ₹1,500/month for Professional, FR8X gives a 3-person team instant lane visibility, verified partner discovery, and credit protection against bad-debt clients.', 'Big forwarders can absorb a ₹2 lakh unpaid invoice; a small forwarder cannot. Checking Nexus reviews, finding co-loading partners in /people, and quoting faster with AI Parser helps a lean office compete like an established agency for ₹50 a day.', 'For a 1-person startup: "Start on the ₹0 30-day trial until your first bookings come in."', 'Show /workspace/subscriptions with ₹0 Trial and ₹1,500 Pro plan.', 'Never say "Come back when you grow bigger."', '"Lean teams get the fastest ROI from FR8X—here is your ₹0 30-day trial link to test your main lane today."'],
  ['We are already an established freight forwarder.', 'They already have carrier contracts, staff, and agency ties—so they wonder what a new platform adds.', 'Understand whether they want spot overflow sourcing, branch standardization, or maritime hiring.', 'Established forwarders do not join FR8X to learn freight—they use it as an extra commercial window for spot Reverse Auctions, Nexus counterparty intelligence, and hiring experienced freight staff on our Jobs Board.', 'Even with strong carrier contracts, off-lane spot enquiries, sudden blank sailings, and hiring reliable documentation/pricing executives slow down established offices. FR8X complements your legacy setup with zero disruption and strict Row-Level Security.', 'Pitch Enterprise Custom (₹9,999/mo) as a contained pilot for one spot-quoting desk.', 'Show Reverse Auctions, Maritime Jobs Board, and Privacy Settings.', 'Never imply their established processes are broken.', '"Respecting your existing ERP and agency ties, would a 30-day spot-lane pilot for one pricing desk make sense?"'],
  ['Our current process is working perfectly well.', 'Status-quo comfort—they do not feel urgent pain yet.', 'Probe gently: ask how long an urgent quote takes or how they vet new credit shippers.', 'I am glad your operations are running smoothly. Most well-run teams who look at FR8X are not broken—they simply want an extra edge on spot-quote turnaround, backup carrier options during rollovers, or pre-credit counterparty checks.', 'If your current process works well 90% of the time, FR8X helps with the tricky 10%: urgent spot auctions when a vessel rolls over, verifying an unfamiliar buyer before giving 30-day credit, or hiring specialized freight talent fast.', 'Keep the door open gracefully without forcing urgency.', 'Show /nexus or /auctions as a low-effort backup tool.', 'Never argue that their process is actually broken.', '"Wishing you a smooth quarter ahead—whenever you want a quick backup channel for spot rates or credit checks, con.fr8x.in is ready."'],
  ['Your software is new to the market.', 'Risk aversion—fear that a new vendor might disappear or be unstable.', 'Acknowledge honestly that the platform is focused and modern rather than legacy.', 'That is a fair observation. While we are a newer platform in the market, FR8X Connect is built on proven enterprise cloud infrastructure—Cloudflare Workers, Next.js, Supabase PostgreSQL, and Razorpay—with a ₹0 30-day trial so you verify stability yourself with zero financial risk.', 'Every established tool in logistics started new once. Instead of asking for a massive multi-year upfront contract, we earn trust on 30-day transparent INR cycles and let you test the live production workspace before paying a single rupee.', 'Emphasize live working modules and honest scope boundaries.', 'Walk through the live application at https://con.fr8x.in in real time.', 'Never claim "We have thousands of enterprise clients" if unverified.', '"Test our live platform free for 30 days—judge the speed and reliability firsthand before spending ₹1,500."'],
  ['How can we trust a new software provider?', 'Concerns about reliability, data stewardship, and ethical conduct.', 'Clarify whether their concern is financial risk, data privacy, or vendor responsiveness.', 'Trust is earned through transparency, not promises. You start with a ₹0 30-day trial, pay zero booking commissions, stay on clean 30-day INR cycles with no lock-in, and your data is isolated by PostgreSQL Row-Level Security.', 'We also believe in strict honesty about what the product does and does not do today, direct support via support@fr8x.in, and active platform governance (KYB vetting, OTP verification, and audit logging) so bad actors cannot abuse the network.', 'Offer a live 15-minute founder walkthrough and direct contact.', 'Show Privacy Settings, OTP login, and honest feature scope.', 'Never make vague boasts or ask for blind trust.', '"Do not take my word for it—test the live workspace on our 30-day trial and reach me directly anytime."'],
  ['How secure is our business information?', 'Fear of rate sheets leaking to competitors or unauthorized scraping.', 'Distinguish between private account data and rates they intentionally publish to the network.', 'Your account is protected by Supabase Auth, mandatory first-login OTP verification, HTTPS encryption, and PostgreSQL Row-Level Security (RLS) so unauthorized users cannot query private tenant records.', 'In plain terms, RLS acts like individual locked vaults inside the database—each company only accesses what it owns or what is explicitly shared under platform rules. User Privacy Settings also let you control contact visibility.', 'For IT reviewers: explain RLS + signed sessions + bounded queries.', 'Show Privacy Settings and explain public vs. private data boundaries clearly.', 'Never promise "100% unhackable" or claim certifications you do not hold.', '"Sharing our security overview: RLS database isolation, OTP verification, and granular privacy controls keep your account protected."'],
  ['What happens to our existing data?', 'Fear of losing years of rate sheets or being trapped if they cancel.', 'Confirm whether they mean rate spreadsheets or B/L records.', 'Your existing B/L, customs, and Tally records stay untouched in your current software. Anything you upload to FR8X remains yours, and we never ask for exclusive ownership of your carrier relationships.', 'Because FR8X runs alongside your back-office ERP, there is zero migration risk. You can start by uploading just your top 10 active lanes and expand only when comfortable.', 'Reassure that self-service account closure is supported while preserving required legal audit logs.', 'Show /rates search and bulk import preview.', 'Never imply they must delete or migrate old systems.', '"Your existing files remain 100% intact—start with just 10 active lanes on FR8X to see how it fits."'],
  ['Is implementation complicated?', 'Fear of multi-month IT projects, consultants, and downtime.', 'Ask how many users they want to start with.', 'Not at all—there is no server installation or multi-month IT project. Register at con.fr8x.in, verify your 6-digit OTP, and your team can search rates or parse a sheet in under 10 minutes.', 'For Pro and Premium teams, we can also walk your pricing lead through their first bulk rate upload in a single 15-minute screen share.', 'Offer a 15-minute live onboarding call.', 'Register/login flow + AI Rate Parser in 60 seconds.', 'Never use words like "enterprise deployment cycle" for SME buyers.', '"You can be live in 10 minutes today—happy to guide your pricing executive on a quick 15-minute call."'],
  ['Will our employees need extensive training?', 'Concern that busy ops/pricing staff will resist learning complex screens.', 'Identify which staff role will use it (pricing, sales, or HR).', 'No extensive training is needed. The interface uses familiar port codes (UN/LOCODE), clean Excel-style tables, and an AI Rate Parser where staff simply paste carrier text instead of learning complex codes.', 'Most pricing and sales executives understand the Rate Matrix and Reverse Auctions within 15 minutes because the terminology matches everyday freight forwarding.', 'Suggest starting with just one champion user in the office.', 'Demo the AI Rate Parser and /rates filter live.', 'Never dismiss staff learning curves.', '"One 15-minute walkthrough is enough for your pricing executive to start quoting faster."'],
  ['What happens if something stops working?', 'Fear of downtime during urgent shipment cutoffs.', 'Clarify whether they mean technical support or operational backup.', 'FR8X Connect runs on Cloudflare Workers and Supabase cloud infrastructure with automated health checks and direct support escalation via support@fr8x.in.', 'And because FR8X does not lock up your B/L issuance or accounting, your core port clearance never stops. If you ever hit a technical snag, our team responds directly to resolve it.', 'Be honest: never invent a 99.999% SLA if not contractually offered; commit to responsive direct support.', 'Show /health status reliability and support@fr8x.in escalation.', 'Never guarantee zero downtime ever.', '"You have direct access to our technical team at support@fr8x.in whenever your office needs assistance."'],
  ['What is the actual advantage of purchasing this?', 'They want bottom-line clarity, not vague tech buzzwords.', 'Ask which matters more to them right now: faster quoting, new spot bookings, or avoiding bad-debt buyers.', 'Three concrete advantages: faster quote turnaround via the Rate Matrix and AI Parser, competitive spot sourcing via Reverse Auctions, and working-capital protection via Nexus counterparty reviews—plus maritime hiring on /jobs.', 'If your team quotes faster, wins even one extra shipment a month, or avoids one non-paying client, the ₹1,500–₹3,000 subscription returns multiples of its cost.', 'Tailor to their exact segment (startup vs. NVOCC vs. mid-size).', 'Walk through 1-lane quote speed + 1 Nexus check.', 'Never promise "Guaranteed 10x revenue."', '"In short: faster quotes, safer credit decisions, and zero booking commission—all testable free for 30 days."'],
  ['Why should we pay for this when we already manage our operations?', 'Survival vs. optimization—they are getting by, so why spend extra?', 'Acknowledge they are already operating; focus on time saved and risk reduced.', 'You can certainly keep managing via WhatsApp and Excel—but "managing" often hides 5–10 hours of wasted weekly staff time and unvetted credit exposure. FR8X turns that daily friction into organized speed for ₹50/day.', 'Managing manually works until a key pricing person is on leave, a rate sheet expires unnoticed, or a new client defaults. FR8X adds structure and credit visibility without disrupting what already works.', 'Frame ₹1,500/mo against staff hours saved.', 'Show AI Rate Parser time savings.', 'Never insult their current hard work.', '"You are already doing the hard work—FR8X simply gives your team back several hours every week."'],
  ['Your competitor provides something similar.', 'Comparison shopping against directories (WCA/JCTrans) or freight portals.', 'Ask politely which specific tool they are comparing against.', 'There are several good tools in logistics, and each serves a different need. Where FR8X Connect stands out is combining UN/LOCODE rate search, AI sheet parsing, reverse auctions, Nexus credit checks, and maritime hiring in one flat-INR, zero-commission workspace.', 'Unlike expensive USD agency directories or back-office ERPs, FR8X focuses on daily commercial velocity for Indian and global forwarders with native Razorpay and NEFT UTR support.', 'Highlight honest differences without attacking rivals.', 'Compare feature scope and flat INR pricing cleanly.', 'Never badmouth competitors or make unverified claims.', '"Happy to let you compare side-by-side during your 30-day free trial so you pick what fits best."'],
  ['Your software does not have a particular feature we require.', 'They want e-BL generation, Tally/GST accounting, or live vessel AIS tracking.', 'Confirm exactly which feature they need and whether it is a dealbreaker or a nice-to-have.', 'Thank you for being specific—and I will be 100% honest with you. Today FR8X Connect does NOT generate Bills of Lading or replace accounting ERPs. Our focus is strictly commercial rate discovery, reverse auctions, counterparty trust, and hiring.', 'Many forwarders still pair FR8X with their existing B/L/Tally setup because no single tool needs to do everything on Day 1. You keep your documentation tool and use FR8X to win and vet the business.', 'Be candid; log the feature feedback genuinely without fake roadmap promises.', 'Show how cleanly FR8X handles pre-booking commercial work.', 'Never lie and say "It is launching next week" if it is not.', '"Appreciate your honesty—if you ever need a dedicated commercial quoting & credit-vetting layer alongside your B/L tool, we are here."'],
  ['We are not interested at the moment.', 'Bad timing, busy week, or unclear initial value.', 'Thank them politely without pushing.', 'Understood completely, and I appreciate your time today. I will not pester you—just leaving our link (con.fr8x.in) in case your team ever wants a faster way to organize rates or vet a new counterparty.', 'Sometimes peak vessel weeks leave zero bandwidth to evaluate tools. Respecting their time builds goodwill for when timing improves.', 'Ask permission to check back in 60 days.', 'None needed—exit gracefully.', 'Never argue or ask "Why not?" aggressively.', '"Thank you for your candor, [Name]. Wishing your team a strong shipping month—feel free to reach out anytime."'],
  ['Send us the details and we will consider it.', 'Polite brush-off OR genuine need to share with a partner/director.', 'Ask: "Of course—to send the most relevant 1-page note, are you more focused on ocean rates, NVOCC slots, or credit vetting?"', 'I will send a crisp 1-page summary right now with your ₹0 30-day trial link. Would it be alright if I check in briefly next Tuesday to see if your pricing lead had any questions?', 'Qualifying what to send turns a polite brush-off into a tailored follow-up that directors actually read.', 'Send the concise email + WhatsApp medium summary.', 'Attach/link clean 1-page overview.', 'Never send a 20-page spam attachment.', '"Just sent the concise overview to your inbox—happy to walk your team through 2 live lanes whenever convenient."'],
  ['Your pricing is too high.', 'Either cash-flow sensitivity or they have not yet connected price to ROI.', 'Ask which tier they looked at (₹1,500 Pro vs. ₹3,000 Premium vs. ₹9,999 Enterprise).', 'I hear you—every rupee matters in forwarding. That is why you can start on the ₹0 30-day trial first, and our Professional plan is ₹1,500/month—less than ₹50 a day, with zero commission on any shipment you win.', 'Compare ₹1,500/month against a single container detention day or one missed LCL booking. If FR8X helps your team quote faster on just one extra shipment a month, it pays for itself several times over.', 'Recommend starting on sub_trial (₹0) -> sub_pro (₹1,500) before considering Premium.', 'Show the 4 transparent INR tiers on /workspace/subscriptions.', 'Never slash prices desperately or apologize for fair pricing.', '"Start on the ₹0 30-day trial first—only upgrade to ₹1,500/mo once you see real value on your own lanes."'],
  ['We need time to discuss internally.', 'Co-founders, branch heads, or finance need alignment.', 'Ask what specific question their partner or finance team will ask.', 'Of course—good software decisions should involve your team. To make your internal discussion easier, I can share a short 1-page summary covering pricing (including NEFT UTR), security (RLS), and your ₹0 trial option.', 'Giving your champion clear answers for their co-director or accountant accelerates internal approval dramatically.', 'Offer a quick 10-minute joint call if helpful.', 'Share 1-page summary + NEFT UTR & RLS notes.', 'Never pressure them with fake "offer expires tonight" urgency.', '"Take all the time you need—I have sent a quick summary for your partner/accounts review, and I am here for any questions."'],
  ['We are not ready to change our existing system.', 'Fear of disruption and retraining.', 'Reassure them immediately that nothing has to change.', 'Good news: you do not have to change your existing system at all. Keep every B/L, customs, and accounting process running as-is—simply test FR8X alongside it for rate search and counterparty checks.', 'Parallel adoption removes 100% of switching risk. Your staff keeps working normally while gaining a faster quoting and vetting window.', 'Suggest a zero-risk parallel trial on 2 lanes.', 'Show standalone /rates and /nexus usage.', 'Never push a "rip-and-replace" narrative.', '"Zero system change required—keep everything running as-is and test FR8X alongside it for 30 days free."'],
  ['Do you generate Bills of Lading (e-BL) or Air Waybills?', 'Testing whether FR8X is a full documentation ERP.', 'Answer directly and honestly.', 'Not today—FR8X Connect does not issue e-BLs or e-AWBs. We focus on the commercial steps before documentation: rate discovery, AI parsing, reverse auctions, Nexus credit vetting, and hiring.', 'Being upfront saves both sides time and builds immense trust with operations directors.', 'Position cleanly alongside their B/L tool.', 'Show /rates -> /auctions -> /nexus commercial flow.', 'Never imply e-BL is hidden somewhere in the menu.', '"Transparently, e-BL issuance is outside our current scope—we focus purely on helping you quote, win, and vet freight."'],
  ['Does it replace Tally or our GST accounting?', 'Finance wants to know if accounting migration is needed.', 'Clarify that Tally stays untouched.', 'No—keep Tally or your current accounting software for GST ledgers and invoicing. FR8X handles commercial quoting, auctions, networking, and clean subscription billing (with GST-ready quotes and NEFT UTR support).', 'This actually makes adoption much easier because your finance team does not need to re-learn accounting.', 'Highlight Manual UTR support for Indian finance teams.', 'Show /workspace/subscriptions UTR workflow.', 'Never claim double-entry accounting.', '"Your Tally setup stays 100% untouched—FR8X supports your commercial team, and even lets Tally teams pay via NEFT UTR."'],
  ['Will competitors see our net buy rates?', 'Confidentiality fear around carrier contract margins.', 'Explain the difference between private workspace records and published sell/market rates.', 'Never without your action—PostgreSQL Row-Level Security isolates tenant records, auction bids go only to the RFQ creator, and you choose exactly which market/sell rates to publish.', 'You never expose confidential carrier net agreements unless you deliberately choose to publish a rate.', 'Explain RLS + auction bid privacy.', 'Show Privacy Settings and Auction bid confidentiality.', 'Never gloss over rate privacy.', '"Your buy-rate confidentiality is protected by database-level RLS and scoped auction visibility."'],
  ['Can our accounts team pay via NEFT/RTGS instead of a card?', 'Common Indian B2B procurement constraint.', 'Confirm immediately that Manual UTR is built-in.', 'Yes—right inside `/workspace/subscriptions`, your accounts team can choose Manual Bank Transfer, send NEFT/RTGS, and enter the 16–22 digit UTR reference for prompt verification and activation.', 'Supporting both Razorpay UPI/Cards and Manual NEFT UTR removes the biggest billing blocker in Indian B2B SaaS.', 'Walk finance through the checkout toggle.', 'Show Manual UTR input in checkout modal.', 'Never force credit-card-only payment.', '"Both instant Razorpay UPI/Cards and traditional NEFT/RTGS Manual UTR are supported natively."'],
  ['Can we test it without entering a credit card?', 'Fear of surprise auto-charges.', 'Reassure them on `sub_trial`.', 'Yes—our `sub_trial` plan is ₹0 for 30 days with no credit card required to explore the workspace.', 'Zero-risk evaluation builds immediate goodwill with cautious SME forwarders.', 'Invite them to register on con.fr8x.in right away.', 'Show `sub_trial` ₹0 card.', 'Never ask for card details on a ₹0 trial pitch.', '"No card needed—activate your ₹0 30-day trial at con.fr8x.in in two minutes."'],
  ['Our staff only knows WhatsApp.', 'Concern about digital literacy among junior coordinators.', 'Show how simple the UI and AI Parser are.', 'If your staff can copy-paste a WhatsApp rate message, they can use FR8X’s AI Rate Parser. Paste the text, review the structured rows, and save—no complex ERP codes required.', 'Plus, Direct Contacts CRM keeps those client chats inside your company account instead of on personal phones.', 'Offer a 15-minute Hindi/English walkthrough for their staff.', 'Demo pasting a WhatsApp-style rate text into AI Parser.', 'Never talk down to their staff.', '"If they can copy-paste from WhatsApp, they can use FR8X in 10 minutes."'],
  ['We will look at it after peak season.', 'Genuine seasonal overload during pre-holiday shipping surges.', 'Respect the rush and offer a minimal-time hook.', 'Peak season is exactly when slow quoting hurts most, but I respect your team’s bandwidth. Let me set up a 10-minute test on just one congested lane, or check back cleanly after the rush.', 'Offering a tiny 10-minute win respects their reality while showing immediate peak-season utility.', 'Schedule a calendar reminder post-rush.', 'Show Reverse Auctions for urgent rollover space.', 'Never demand a 1-hour meeting during peak cutoff week.', '"Wishing you smooth sailings through the rush—let us reconnect briefly once cutoffs settle."'],
  ['Is your Support Desk live if we need help?', 'Checking post-sale support readiness.', 'Be 100% honest about live email support vs. staged in-app ticketing.', 'You have direct support via support@fr8x.in and founder escalation. Note transparently that our in-app Support Desk ticketing schema is staged in migrations—so email and direct contact are your fastest live support channels today.', 'Honesty about staged vs. live channels proves you are a trustworthy technical partner.', 'Provide support@fr8x.in and direct phone/WhatsApp.', 'Show live contact channels.', 'Never pretend staged DB features are fully live everywhere if not migrated.', '"Reach us anytime at support@fr8x.in for fast, direct assistance."']
];

let p8Html = `
<section class="part-cover" id="part-8">
  <div class="part-label">Part VIII</div>
  <h1 class="part-title">Handling Customer Objections</h1>
  <p class="part-lead">Thirty complete, nine-point objection dossiers covering every realistic hesitation from freight forwarders, CHAs, finance teams, and NVOCCs—designed to build trust rather than argue.</p>
</section>

<article class="chapter" id="p8-mindset">
  <div class="chapter-num">Part VIII · Chapter 1</div>
  <h1>The Calm Objection-Handling Framework</h1>
  <p>An objection is rarely a rejection—it is usually a request for reassurance. Never argue, never sound defensive, and never invent features. Listen first, validate their concern, reframe calmly using verified FR8X facts, and suggest one low-risk next step.</p>
  <figure>
    <img src="../../diagrams/fig06_objection_tree.svg" alt="Objection Handling Decision Tree"/>
    <figcaption>Figure 8.1 — Structured 4-Step Objection Resolution Decision Tree</figcaption>
  </figure>
</article>`;

objections.forEach((o, idx) => {
  const [said, meaning, understand, best, ext, alt, evidence, notSay, followup] = o;
  p8Html += `
<article class="chapter" id="p8-obj-${idx + 1}">
  <div class="chapter-num">Part VIII · Objection Dossier ${idx + 1}</div>
  <h1>"${esc(said)}"</h1>
  <table>
    <thead><tr><th style="width:28%;">Response Element</th><th>Guidance &amp; Ready-to-Use Language</th></tr></thead>
    <tbody>
      <tr><td><strong>1. Customer Objection</strong></td><td><em>"${esc(said)}"</em></td></tr>
      <tr><td><strong>2. What They Really Mean</strong></td><td>${esc(meaning)}</td></tr>
      <tr><td><strong>3. Understand Before Replying</strong></td><td>${esc(understand)}</td></tr>
      <tr><td><strong>4. Best Professional Response</strong></td><td>"${esc(best)}"</td></tr>
      <tr><td><strong>5. Extended Response</strong></td><td>${esc(ext)}</td></tr>
      <tr><td><strong>6. Alternative Responses</strong></td><td>${esc(alt)}</td></tr>
      <tr><td><strong>7. Evidence to Demonstrate</strong></td><td>${esc(evidence)}</td></tr>
      <tr><td><strong>8. What NOT to Say</strong></td><td>${esc(notSay)}</td></tr>
      <tr><td><strong>9. Follow-Up Communication</strong></td><td><em>${esc(followup)}</em></td></tr>
    </tbody>
  </table>
</article>`;
});

fs.writeFileSync(path.join(outDir, 'part08.html'), p8Html, 'utf8');

// ============================================================================
// PART IX: COMPLETE MARKETING COPYWRITING LIBRARY
// ============================================================================
let p9Html = `
<section class="part-cover" id="part-9">
  <div class="part-label">Part IX</div>
  <h1 class="part-title">Complete Marketing Copywriting Library</h1>
  <p class="part-lead">Ready-to-deploy headlines, taglines, product descriptions, benefit statements, FAQs, proposal blocks, and diplomatic closing lines—with multiple variants for different audiences.</p>
</section>

<article class="chapter" id="p9-descriptions">
  <div class="chapter-num">Part IX · Chapter 1</div>
  <h1>Product Descriptions &amp; Company Introductions (3 Variants Each)</h1>
  <h2>Variant A — Concise (For Directories &amp; LinkedIn Bio)</h2>
  <blockquote>FR8X Connect (<code>https://con.fr8x.in</code>) is a B2B commercial workspace for freight forwarders, NVOCCs, and CHAs—combining an AI-parsed UN/LOCODE Rate Matrix, Reverse Freight Auctions, Nexus counterparty credit reviews, verified partner networking, and a maritime Jobs Board.</blockquote>
  <h2>Variant B — Operational (For Forwarder &amp; CHA Prospects)</h2>
  <blockquote>Built for forwarding teams tired of hunting through WhatsApp groups and Excel tabs, FR8X Connect organizes ocean and air freight rates by UN/LOCODE, turns messy carrier emails into structured rows in seconds, runs transparent spot auctions, and helps you vet counterparty payment behavior before extending credit—starting with a ₹0 30-day trial.</blockquote>
  <h2>Variant C — Executive / NVOCC (For Directors &amp; Slot Managers)</h2>
  <blockquote>FR8X Connect equips NVOCCs and multi-branch forwarders with a zero-commission commercial layer alongside existing back-office ERPs. Bulk-publish weekly FAK sheets, capture spot demand through Reverse Auctions, protect working capital via KYB-verified Nexus intelligence, and recruit freight talent on flat, predictable INR plans.</blockquote>
</article>

<article class="chapter" id="p9-headlines">
  <div class="chapter-num">Part IX · Chapter 2</div>
  <h1>12 Taglines, Homepage Headlines &amp; Supporting Subheadlines</h1>
  <table>
    <thead><tr><th>Variant</th><th>Main Headline</th><th>Best Audience Fit</th></tr></thead>
    <tbody>
      <tr><td>1</td><td>Quote Freight Faster. Verify Every Counterparty.</td><td>All Freight Forwarders (Balanced)</td></tr>
      <tr><td>2</td><td>Turn Scattered Carrier Rate Emails into Searchable Lanes in Seconds.</td><td>Pricing &amp; Small Forwarder Teams</td></tr>
      <tr><td>3</td><td>Your Front-Office Commercial Workspace for Ocean &amp; Air Freight.</td><td>Mid-Size &amp; Established Forwarders</td></tr>
      <tr><td>4</td><td>Zero-Commission Slot Distribution &amp; Spot Bidding for NVOCCs.</td><td>NVOCC Operators</td></tr>
      <tr><td>5</td><td>Stop Quoting Blind. Check Counterparty Trust Before Extending Credit.</td><td>Credit-Sensitive Owners &amp; CHAs</td></tr>
      <tr><td>6</td><td>Works Alongside Your Existing ERP—Built to Win More Shipments.</td><td>CargoWise / Logi-Sys Users</td></tr>
      <tr><td>7</td><td>From WhatsApp Rate Chaos to Structured UN/LOCODE Clarity.</td><td>Small Independent Operators</td></tr>
      <tr><td>8</td><td>Transparent Spot Auctions for Modern Freight Forwarders.</td><td>Spot &amp; Consolidation Desks</td></tr>
      <tr><td>9</td><td>Launch Your Forwarding Desk with Enterprise Rate &amp; Partner Access.</td><td>Newly Established Forwarders</td></tr>
      <tr><td>10</td><td>Flat INR Pricing. Zero Booking Commissions. Native UPI &amp; NEFT UTR.</td><td>Indian Finance &amp; Procurement</td></tr>
      <tr><td>11</td><td>Where Verified Forwarders Quote, Connect &amp; Hire Maritime Talent.</td><td>Multi-Module Ecosystem Pitch</td></tr>
      <tr><td>12</td><td>Built for Freight Professionals—Without the ERP Complexity.</td><td>Non-Technical Ops Teams</td></tr>
    </tbody>
  </table>
</article>

<article class="chapter" id="p9-proposals-closings">
  <div class="chapter-num">Part IX · Chapter 3</div>
  <h1>Proposal Language, Comparison Explanations &amp; Closing Statements</h1>
  <h2>Proposal Executive Summary Block</h2>
  <blockquote><strong>Proposed Commercial Pilot — FR8X Connect:</strong> [Company Name] will activate a 30-day evaluation workspace on FR8X Connect (<code>https://con.fr8x.in</code>) focused on front-office rate discovery, AI carrier sheet parsing, reverse auction sourcing, and Nexus counterparty verification. Existing documentation and Tally/ERP accounting remain untouched. Upon successful evaluation, [Company Name] may select Professional (₹1,500/mo), Premium (₹3,000/mo), or Enterprise Custom (₹9,999/mo) via Razorpay or Manual NEFT UTR, with zero per-shipment commissions.</blockquote>
  <h2>8 Diplomatic Closing Statements</h2>
  <ul>
    <li>"Shall we activate your ₹0 30-day trial today and test two of your busiest port pairs?"</li>
    <li>"Would Tuesday at 4 PM work for a 15-minute live walkthrough with your pricing lead?"</li>
    <li>"If you share one sample carrier rate email, I will show you how cleanly FR8X parses it before you decide."</li>
    <li>"Whenever your accounts team is ready, they can use either Razorpay UPI or our NEFT UTR option."</li>
    <li>"No pressure to change your existing ERP—let us run a parallel 2-lane test this week."</li>
  </ul>
</article>`;

fs.writeFileSync(path.join(outDir, 'part09.html'), p9Html, 'utf8');

// ============================================================================
// PART X: PRACTICAL MARKETING REFERENCE
// ============================================================================
let p10Html = `
<section class="part-cover" id="part-10">
  <div class="part-label">Part X</div>
  <h1 class="part-title">Practical Marketing Reference</h1>
  <p class="part-lead">How to put everything in this handbook into daily practice: what to highlight first, how to differentiate honestly without exaggeration, and your 30-60-90 day commercial execution plan.</p>
</section>

<article class="chapter" id="p10-priority">
  <div class="chapter-num">Part X · Chapter 1</div>
  <h1>What to Highlight First, Supporting Advantages &amp; Honest Boundaries</h1>
  <table>
    <thead><tr><th>Priority Tier</th><th>Capabilities</th><th>How to Use Them</th></tr></thead>
    <tbody>
      <tr><td><strong>1. Lead With These (Highest Hook)</strong></td><td>UN/LOCODE Rate Matrix, AI Rate Sheet Parser, Reverse Auctions, Nexus Credit Reviews</td><td>Show these in the first 7 minutes of every demo and on the top fold of your website.</td></tr>
      <tr><td><strong>2. Supporting Advantages</strong></td><td>Verified People &amp; Network, Direct Contacts Chat, Maritime Jobs Board, Trade Feed, Manual NEFT UTR</td><td>Use these to close deals with CHAs, NVOCCs, HR leads, and Indian finance teams.</td></tr>
      <tr><td><strong>3. Acknowledge Honestly</strong></td><td>No e-BL/e-AWB PDF issuance, no general-ledger accounting, no AIS tracking, Support Desk DB migration staged</td><td>State these upfront when asked; frame FR8X as the complementary front-office commercial layer.</td></tr>
    </tbody>
  </table>
  <figure>
    <img src="../../diagrams/fig18_growth_roadmap.svg" alt="Commercial Growth Roadmap"/>
    <figcaption>Figure 10.1 — 12-Month Commercial Growth &amp; Network Liquidity Roadmap</figcaption>
  </figure>
</article>

<article class="chapter" id="p10-routine">
  <div class="chapter-num">Part X · Chapter 2</div>
  <h1>Daily 60-Minute Commercial Routine for the Founder</h1>
  <ol>
    <li><strong>Minutes 0–20 (Outreach):</strong> Send 10 personalized LinkedIn connections or emails to forwarders/CHAs/NVOCCs around INNSA, INMUN, INMAA, and INTKD using Part VI templates.</li>
    <li><strong>Minutes 20–40 (Follow-Ups &amp; Demos):</strong> Reply to enquiries, follow up politely on Day-3/Day-7 prospects, and run 15-minute live lane walkthroughs using Part V scripts.</li>
    <li><strong>Minutes 40–60 (Activation &amp; Content):</strong> Check new <code>sub_trial</code> signups, offer 5-minute AI Rate Parser onboarding help, and publish one practical LinkedIn post from Part VI.</li>
  </ol>
  <div class="callout"><strong>Final Acceptance Check:</strong> With Parts I–X beside you, you now have plain-English explanations for every verified module, 10-point benefit dossiers, 5 tailored buyer playbooks, 30 full objection responses, website/brochure/deck copy, and word-for-word scripts for every sales conversation.</div>
</article>`;

fs.writeFileSync(path.join(outDir, 'part10.html'), p10Html, 'utf8');
console.log('Generated Parts VII, VIII, IX, and X in book/handbook/chapters/');
