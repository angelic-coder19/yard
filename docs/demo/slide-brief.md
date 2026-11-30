# Slide brief for Yard (paste this into Claude, attach `brand/Yard-Brand.jpeg`)

Make a 5-slide deck for a 5-minute student project talk. Export it as **PowerPoint (.pptx) or PDF**, because the organizers load every deck onto one laptop. Keep the slides visual: images, diagrams, and short phrases, with no paragraphs. Put the speaker script in each slide's notes.

## Event constraints (from the organizers' guidelines)
- Event: MCS Innovation Exchange, Department of Mathematics & Computer Science, University of Arkansas at Pine Bluff (UAPB). Tuesday, December 1, 5:00 to 7:00 PM, STEM Conference Room.
- Format: **Option 1, Project/Software/Prototype**. **5 slides maximum, 5 minutes total.** Write the script to land at about **4:30**.
- Required slide order and timing:
  1. Project Title (15 sec): project name, student name, faculty mentor
  2. The Problem (45 sec)
  3. Your Solution (1 min 15 sec)
  4. Technology & Progress (1 min 30 sec): tools, diagram, screenshots or demo
  5. Results & Next Steps (1 min 15 sec)
- The audience is CS professors, CS students, and incoming freshmen. Use plain language with just enough technical depth for the professors.

## Brand
- Use the attached `Yard-Brand.jpeg`. It contains the full logo, the horizontal logo, the app icon, the simplified logo, the favicon, and a monochrome/dark version. The mascot ("Yard") is a gold arch-shaped character with a graduation cap, holding a megaphone.
- Colors (approximate, so sample the exact values from the image): navy `#0E1A3A`, gold `#E9AE35`, cream background `#FBF3E7`. Use navy text on cream, with gold accents. A navy slide using the monochrome logo works well as the title slide.
- Font: a rounded, heavy sans-serif for headings (to match the "Yard" wordmark) and a clean sans-serif for body text.
- Tone: friendly and confident, HBCU campus energy. No stock-photo clichés.

## Content

### Slide 1: Title
- **Yard**, with the tagline "Every campus event, in one feed."
- Presenter: Angel Yuzya, Computer Science, UAPB
- Faculty mentor: I don't have one
- Use the full mascot logo.

### Slide 2: The Problem
- Campus events are scattered across Instagram, GroupMe chats, flyers, campus calendars, and Office of Engagement emails.
- If you're not in the right group chat, you never hear about the event. Freshmen and commuters miss the most.
- Organizers already post everywhere. Asking them to post in one more app doesn't work.
- Visual idea: a phone screen buried under scattered app icons and flyers, with one student looking lost.
- Speaker notes: tell a short, real story of missing an event because it was only in a group chat. [Angel: use your own true example.]

### Slide 3: The Solution
- **Yard collects events from where they already live and puts them in one feed per campus.**
- **Meet Yard, the character:** Yard lives in org group chats. An organizer posts a flyer or message as usual, then types **"@yard"**. Yard reads the post, adds the event to the campus feed, and replies in the chat to confirm.
- **Zero extra work for organizers:** they do one word, or nothing at all (campus calendar sync).
- **Privacy by design:** Yard only processes a post when someone summons it with @yard. It doesn't store the chat. It saves only the events it accepted.
- Visual idea: a GroupMe-style chat bubble with a flyer, a reply saying "@yard", then Yard's reply "✅ Added: Homecoming Kickback, Fri 8 PM, Student Union", and an arrow to a phone showing the Yard feed.

### Slide 4: Technology & Progress (show the pipeline diagram; Angel does the live demo here)
Diagram (left to right):
```
SOURCES                    YARD INGESTION PIPELINE                         STUDENTS
GroupMe chat ("@yard") ─┐
                        ├─► webhook ─► AI extraction ─► validation ─► de-dupe ─► PostgreSQL ─► Feed API ─► Yard feed
UAPB campus calendar ───┘   (Next.js)  (reads text +    (zod schema)  (skip if   (source of     (Next.js)
  (public JSON API,                     flyer images)                 already    truth)
   no AI needed)                                                      added)
                                   └──► Yard replies in the chat to confirm
```
- Stack: **Next.js + TypeScript**, **PostgreSQL** (source of truth), **Redis** (cache; in progress), **Docker Compose** (local infrastructure), **Google Gemini** (AI extraction from text and flyer images), **GroupMe Bots API**.
- Key design choice to say out loud: **use AI only where the data is messy.** Chat posts and flyers go through AI. The campus calendar is already structured, so Yard imports it directly. That's cheaper, faster, and more reliable.
- Engineering process: full SDLC planning package, architecture decision records (for example, "PostgreSQL as source of truth"), and feature branches with pull requests for every change.
- Leave room for: a screenshot of the feed page and a screenshot of Yard replying in GroupMe. [Angel adds these after the build.]
- Speaker notes: "Let me show you." Then the live demo (about 45 sec): post a flyer in the GroupMe group, type @yard, Yard replies, refresh the feed, and the event appears. Backup plan if Wi-Fi fails: play the recorded video.

### Slide 5: Results & Next Steps
- **Working now:** a live prototype. A post in GroupMe plus "@yard" puts the event on the feed in seconds, and the UAPB campus calendar is imported automatically.
- **Next:**
  - Connect org Instagram accounts once, so every new post is imported automatically
  - The Office of Engagement adds Yard to its mailing list, so announcements become events
  - Subscribe to org Google Calendars
  - Redis caching and load testing for speed at scale
  - Expand to other HBCUs, adding Discord and Slack where those schools' orgs use them
- Closing line: "Yard: no event left in the group chat." Include the mascot waving, and invite the audience to "Come try it at my table."

## Accuracy rules for the deck
- Don't invent statistics, user counts, or quotes. If a slide needs a number, put a the honest figures from the previous slides.
- Describe only the features listed above as "working now." Everything else is "next."
