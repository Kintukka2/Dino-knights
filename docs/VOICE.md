# Voice and copy rules

Every string a player reads (story, hints, menus, tooltips, errors) follows this. It is based on how Warcraft III and
StarCraft II write their campaigns, and on published advice from game writers (sources at the end).

**The test for every line: read it out loud.** If a person would not say it, rewrite it.

## Two kinds of text

1. **People talking:** story scenes, chatter during missions, mission outros. This is where character and feeling go.
2. **The game talking:** objectives, hints, briefings, tooltips, buttons, errors. This is plain instruction. No jokes, no
   personality, no narrator.

Never mix them. A tooltip does not have opinions, and a character does not read out a manual.

## People talking

1. **Use contractions.** "I'm", "don't", "we'll", "that's". Only Chancellor Vane avoids them, to sound cold and formal.
2. **Answer the last line.** Dialogue is a conversation, not a row of separate remarks. Ask, answer, react.
3. **Every line does a job.** It gives the player a fact, a goal or a feeling. If it only sounds clever, cut it.
4. **Say it straight.** The player must follow the plot at full reading speed. No riddles, no hinting at what happened.
   "Someone paid those mercenaries" beats "The mercenaries kept their contract in a tin box."
5. **Keep it short.** Aim for 5 to 15 words. Never more than 25 in one line. Three to seven lines in a scene.
6. **One joke per scene at most,** and it comes from who the character is. None in a serious moment.
7. **Let people feel things.** Angry, scared, relieved, proud. An exclamation mark is fine when someone is shouting or
   cheering. One per line, and not on every line.
8. **Say why we are fighting.** Every scene before a mission ends with the player knowing where they are going and why.
9. **Only people who are there can speak.** Each leader has a second who gives news and asks questions.

### How each character talks

| Who | Sounds like | Example |
|---|---|---|
| Marshal Rook (Crown) | A tired, loyal soldier. Direct. Gives orders. | "Pack up, and keep the guards close. I don't trust this road." |
| Warchief Ash (Horde) | Loud, proud, impatient. Short sentences. | "Hold? We're the Horde. We don't hide behind walls." |
| Reeve Thorn (Marsh) | Calm and patient. Thinks about their people first. | "Our people need that water." |
| Quartermaster Pell | Rook's second. Practical, a bit worried. Brings the facts. | "We have a bigger problem." |
| Scout Brak | Ash's second. Eager, loyal, young. | "On it, Warchief. We'll be back by morning." |
| Ranger Fenna | Thorn's second. Alert. Asks the questions the player has. | "You think someone's taking the water?" |
| Chancellor Vane | Polished, cold, looks down on everyone. No contractions. | "A few hired thugs. I am sure you can manage." |
| Captain Dross | A cheerful crook. Calls enemies "friend". | "Sorry, friend, but these wells are closed." |

Cover the name. If you cannot tell who is speaking, rewrite the line. Refer to all of them as "they", or by name.

## The game talking

1. **Objectives start with a verb** and fit on one line. "Clear the mercenary camp". "Free three pens".
2. **Mission descriptions are the situation, then the order.** "The Crown has built an outpost on Horde land. Capture it
   without destroying it."
3. **Hints say what to do, then why.** "Train Royal Guards. They take 30% less damage while standing still."
4. **Unit descriptions say what it is and what it is good at.** "Fast riders on feathered raptors. Good for scouting,
   raiding and flanking."
5. **Effects are plain and exact.** "Your units deal 15% more damage."
6. **Errors say what is wrong and how to fix it.** "Needs 400 feed and 350 iron. You have 380 feed."
7. **Buttons start with a verb,** two words when possible.
8. **Talk to the player as "you".** Contractions are fine. Exclamation marks are not.
9. **Facts come from game data.** Never invent a number, and check "good against" claims with `beats()` in
   `src/ui/hud/logic.ts`.
10. **Same thing, same name.** Feed, Iron, Outpost, Keep, Fortress, Citadel, Siege Corps, plant, pack up.
11. **Plain words.** "Use", not "utilize". No hype: epic, legendary, ultimate, unleash, dominate, immersive, next-gen.

## Habits that make text awkward

These are the mistakes we made before. Look for them when you review.

| Habit | We wrote | Now |
|---|---|---|
| Joke instead of information | "The orders say the road is clear. The orders were written indoors." | "Escort your Siege Corps to Fenwick Ford. The road is supposed to be safe." |
| Hinting instead of saying | "There is dust on the north road, and it has drums in it." | "The Horde's coming, and they're headed straight for us." |
| No contractions | "I do not like being thanked in advance." | "I don't trust this road." |
| A clever closing line | "They will remember it. Three Tyrant Riders join the defence." | "Three Tyrant Riders come back to help you." |
| Objects with opinions | "Slow, heavy and very sure of itself." | "Here comes the first wagon!" |
| Clipped label | "Time star: 6 minutes." | "Finish in 6 minutes for a bonus star." |
| Unusual verb | "Hand an upgrade back for its full price." | "You can refund upgrades at any time." |

## Where text lives

- Story scenes, characters and choices: `src/campaign/story.ts`
- Mission text and chatter: `src/campaign/missions.ts`, `src/campaign/scripted.ts`
- Realms and units: `src/data/defs.ts`. Do not rewrite these in UI code.
- Tagline: "Plant a fortress on a dinosaur. Take theirs."
- Touch wording: `src/ui/kit/touch.ts` swaps "press P" for "tap Plant". Read a new hint both ways.

`tests/campaign.test.ts` checks contractions, line length, exclamation marks and banned words. It cannot tell whether a
line sounds human. Reading it out loud can.

## Sources

- Warcraft III mission transcripts: [The Defense of Strahnbrad](https://warcraft.wiki.gg/wiki/The_Defense_of_Strahnbrad),
  [The Culling](https://warcraft.wiki.gg/wiki/The_Culling_(WC3_Human))
- StarCraft series dialogue: [Wikiquote](https://en.wikiquote.org/wiki/StarCraft)
- [8 key principles of writing effective game dialogue](https://www.gamedeveloper.com/game-platforms/8-key-principles-of-writing-effective-game-dialogue)
- [How to write video game barks](https://howtowriteagame.substack.com/p/how-to-write-video-game-barks)
- [Instructional dialogue](https://amandalynnchartier.substack.com/p/q-and-a-how-do-you-make-instructional)
- [Dialogue that's actually funny](https://www.gamedeveloper.com/design/6-tips-for-writing-video-game-dialogue-that-s-actually-funny)
