# Shadow Studio

English dictation, shadowing and conversation practice.

- `index.html`: **Shadow Studio**. Shadow any YouTube video sentence by sentence. Needs https or `localhost`, because YouTube embeds and the microphone require it.
- The **Dictation & Shadowing 30-day** artifact (https://claude.ai/artifact/GF3xxZvU4scS52LqaE7LDv) is a separate claude.ai artifact; its source is not in this repo.

## Run

Online: **https://nguyen187.github.io/shadow-studio/**

Or locally:

```bash
python3 serve.py
```

Then open http://localhost:8940. Use Safari, Chrome or Edge for speech scoring (it uses the browser's speech recognition). Progress is saved per address, so the online site and localhost keep separate progress.

## How to use Shadow Studio

Three tabs: **Nghe chép** and **Nói đuổi** work on a YouTube video (below); **Hội thoại** is described in its own section and runs on `localhost` only.

1. Paste a YouTube link, or pick one from **Video gợi ý**.
2. Add the transcript once per video. The app remembers it and cuts it two ways: short chunks for dictation (about 7 words, at most ~14), and whole sentences for shadowing (whole sentences grouped to about 14–17 words, at most 30 words / 15 s; a chunk never stops mid-sentence unless one sentence is over 40 words / 22 s; it is cut only at a transcript-line start or at a sentence end, and a sentence end inside a line plays 1.6 s past its estimated time). With the extension (1.2 or later), shadowing follows the video's own pauses: when you open a video a small muted copy plays at 2× in the bottom-right corner and measures how loud the video is (a 10-minute video takes about 5 minutes; it resumes where it stopped if you leave). The app then cuts each shadowing chunk inside a real pause, re-splits the list once when the measuring finishes, and while you listen it keeps playing past a chunk's end until the speaker actually stops (at most 2.5 s more; not when you shortened that sentence with Cuối câu ◂). The levels stay in this browser (localStorage). If the transcript has no punctuation (many auto captions), shadowing cuts between phrases instead: before linking words such as but / so / and / which / because / now, never right after the / a / to / of / very / must…, about 10 words and at most 9 s each. Safari cannot run the extension: there, a sentence end inside a transcript line is still an estimate (played about 2 s past it); use Cuối câu ▸ or Phát thêm cuối câu if a word is still cut. Switching mode keeps your place in the video. YouTube only gives a whole-second timestamp at the start of each transcript line (~8 s apart), so chunks prefer to break at those line starts. A break inside a line is estimated, so playback runs about a second past the estimated end (you may hear the first word of the next sentence rather than lose the last word of this one). In dictation, words you type from the neighbouring sentence are ignored. **Phát thêm cuối câu** (under the video, default 0.5 s, up to 3 s) adds extra time after every sentence if endings still get cut. If a sentence still cuts off words or plays extra ones, use **Đầu câu ◂ ▸ / Cuối câu ◂ ▸** above the sentence: each click moves that edge by 0.5 s, replays the sentence and is remembered.
   - **Automatic (recommended):** install the extension in `extension/` once (see below). Then every time you open a video without a transcript, the app gets it by itself in about 8 seconds: the extension opens the video in a hidden, muted YouTube tab, reads its **Show transcript** panel and closes the tab.
   - **Bookmark:** drag the **⚡ Lấy transcript** button (shown in the transcript box) to Chrome's bookmarks bar once. Then, on any YouTube video page, click that bookmark. It opens the video's own **Show transcript** panel, reads the timestamped lines and sends them to Shadow Studio, which opens in a new tab. Allow pop-ups for youtube.com if Chrome asks. Videos without a transcript on YouTube can't be used.
   - **By hand:** on YouTube, open the description, click **Show transcript**, copy the whole panel (with timestamps) and paste it into the box. `.srt` and `.vtt` text also works.
   - The bookmark points at the address you dragged it from (for example `http://localhost:8940` or the GitHub Pages site), so keep using that same address. If YouTube changes its page layout, the bookmark may stop working; pasting by hand still works.
3. **Nghe chép** (dictation):
   - The video is covered so you only hear it (YouTube captions can't be turned off reliably).
   - `Space` or `Esc` plays the sentence, **Nghe chậm** plays it slower.
   - Type what you heard and press `Enter`. Words you got right show; wrong or missing ones stay hidden except their first letter (red: wrong or missing, orange: close, struck through: extra). After a wrong check the sentence plays again by itself (slower from the 3rd try). `Esc` replays, `Shift`+`Esc` replays slowly, `Tab` reveals one word. Fix it and press `Enter` again.
   - **Gợi ý 1 từ** reveals the next word you're missing. Press `Enter` without changing anything, or **Xem đáp án**, to see the answer. Once the sentence is done, `Enter` moves on.
   - The saved score is your first try. Seeing the answer before any try saves no score.
   - **Lộ trình 4 bước** (4-step route) works one paragraph at a time (whole sentences, about 25–45 s): ① listen to the whole paragraph and write what you can, ② write it phrase by phrase (3–7 words), ③ sentence by sentence, ④ the whole paragraph again. **‹ ›** next to *Đoạn* change paragraph, the ①–④ buttons jump to a step, and `→` / **Câu sau** at the end of a step goes on to the next step, then the next paragraph. Each step keeps its own scores.
4. **Nói đuổi** (shadowing):
   - **Nghe** plays the sentence. **Nói theo** (`R`) plays it, records you repeating it, and scores what speech recognition heard.
   - **Nói theo** first asks for the microphone, then plays the sentence (the button shows **Huỷ** to cancel), then records with a countdown. Press `R` to stop early.
   - Tick **Nói cùng lúc** to speak along with the video instead (wear headphones).
   - **▶ Luyện tự động** runs the whole drill hands-free: play the sentence → record you → score → after 3 seconds, the next sentence. Pick how many times to say each sentence (1–10) next to it. `Space` (or **⏸ Tạm dừng**) pauses and keeps your place; `Space` again resumes from the same sentence and repeat (whatever was playing or recording then is redone). **■ Dừng luyện tự động** or picking another sentence stops the run. Tick **nghe lại giọng mình sau khi chấm** to hear your recording right after each score.
   - **🔁 Nghe lại cả buổi** plays every sentence you recorded, in order: the original, then you. It starts by itself when an automatic run reaches the end of the video, unless you untick **tự nghe lại cả buổi khi xong**. `Space` stops it.
   - **↺ Làm lại từ đầu** clears this video's shadowing scores and recordings and goes back to sentence 1. The transcript and dictation scores stay.
   - **▶ Nghe lại bản ghi** (`P`) plays back your last recording of this sentence; press again to stop.
   - **Mẫu → Bạn** plays the original, then your recording. **Lặp câu** and **Ẩn chữ** help with harder sentences.
   - **📖 Từ phát âm sai (N)** lists every word speech recognition missed or heard wrong in your best try of each sentence in this video (content words first), with its IPA, 🔊 / 🐢 to hear it read (the browser's English voice) and its Vietnamese meaning, plus the sentences it was in (click one to go there). After each score, **📖 Xem IPA và nghĩa…** shows the same for that sentence only. Every score (the automatic drill included) also adds that sentence's wrong words to the top of **📖 Từ sai vừa luyện** under the result, with IPA, a short meaning and 🔊; the list stays while the drill moves on to the next sentence (up to 40 words, cleared with **Xoá** or when you open another video). IPA and meanings come from the Vietnamese Wiktionary (one request for the whole list), with dictionaryapi.dev for IPA it lacks; short function words (the, a, of, is, …) use a built-in list with their weak forms. Lookups are cached in this browser.

### Hội thoại: goal-oriented conversation (localhost only)

Pick a situation (hotel booking, job interview, stand-up meeting, …; filter by category) or write your own with **Tự viết tình huống**: who the partner is, where, and up to three goals. A warm-up screen shows the goals and useful phrases to listen to and say (🎙 scores one try). Then the partner speaks first and the microphone opens when they finish. You can also type.

- **Hôm nay** suggests what to do: review what is due (one round of each exercise that has something due), one reflex exercise, and one conversation. The day after a conversation with corrections, that conversation is offered again as **Diễn lại**. The list is fixed for the day. Without a model it offers only what works without one. It also counts practice time and days in a row. **Xem tiến bộ** shows minutes per day and compares the last 7 days with the 7 before.
- **Your own situations** can carry notes the partner has read: paste your CV and a job description, and the interviewer asks about points in them. **Soạn giúp** fills in the form from one line, and Claude writes useful phrases for the situation. Notes stay in this browser and are sent to the model when you talk; leave out phone numbers and addresses.
- **Giọng máy** picks the partner's voice among the English voices of your Mac; **Đổi giọng mỗi cuộc** brings another accent (American, British, Australian, Indian…) each time. More and better voices: System Settings → Accessibility → Spoken Content.
- **Kiểm tra micro và loa** (about 15 s): run it once in the browser you use, and again after changing microphone, headphones or room. It measures the room, how much of the partner's voice reaches the microphone and your own voice, says what to change, and stores the sound limit used for reaction times. **Chép kết quả** copies the numbers only, never what you said.
- **Your turn** ends by itself after about 1.6 s of silence when your sentence sounds finished, or 3 s when it stops on a word like *and*, *to* or *um*. A thin bar runs out before that; keep talking to cancel it. `Space` ends the turn at once, and interrupts the partner while they speak.
- **Reaction time** runs from the end of the partner's voice to the start of your first words. When it can't be measured (typed answer, interrupted partner, no clear sound), it is left out.
- **Goals** are ticked as you reach them; click one to correct it. Reaching the last one ends the conversation with a goodbye. If the check finishes late, **Đã đủ mục tiêu: Kết thúc** appears next to the goals.
- **Hỏi nhanh đáp nhanh** asks 8 short questions in a row, on the chosen category or situation, with a time target that follows your speed. Corrections come at the end. Its times are kept apart from the situations' times.
- **🔥 Bật câu** shows a Vietnamese phrase and you say it in English at once. It uses the phrases of the situations (your own included), needs no AI, and brings phrases back after some days: later when you were right and fast.
- **🔁 Đổi câu và số** needs no AI either. *Đổi câu* plays a sentence and gives a cue (question, negative, yesterday, more polite…): say the changed sentence at once, 55 patterns that Vietnamese learners often get wrong. *Số và giờ* is prices, times, dates, phone numbers and big numbers, spoken or by ear.
- **🙋 Bạn hỏi** turns the roles around: you see what to find out (price, times, whether breakfast is included…) and ask; the partner answers only what you asked. 16 situations, with new prices, times and names each round. It shows your reaction time, checks the form of your questions, and ends with a short quiz on what you heard. Needs no AI.
- **🧩 Nói vòng** trains you to keep talking when a word is missing: you see a Vietnamese word and describe it in English without saying it. Claude is not told the word and guesses from your description, so a right first guess means you were understood; otherwise it asks back, up to two times. 126 words in 3 levels and 7 topics. Words that were not understood come back after some days. If the guess was another name for the same thing, **Tính là đúng** counts it. Needs Claude.
- In *Bật câu*, *Đổi câu* and *Luyện lỗi này*, an answer that is not on the list of right answers is also shown to Claude, if available: when it is right too, the card changes to right a second or two later and the miss is taken back.
- `Space` presses **Bắt đầu**, ends your turn, or goes on at once (**Tiếp**), in every exercise.
- **⏱ Kể 3 lần** is the 4/3/2 technique: tell the same thing three times in less and less time. It compares words per minute and pauses, and corrects a few sentences after the first round.
- **Click any English word** the partner says (also in phrases, corrections and replays) for its sound and Vietnamese meaning. **🐢** reads a line slowly, **Dịch** translates it. Words you looked up are in **📒 Từ đã tra**, to practise from memory.
- **The summary** shows your average reaction time, words per minute while speaking, pauses over 1 s, corrected sentences, and a line of recent runs. **Nói lại nhanh hơn** repeats the situation with a time target about 10% under your last average.
- **🔁 Nghe lại cả cuộc** (on the summary, or **Nghe lại cuộc đã nói** on the first screen) plays the whole conversation in order: your recorded voice and the partner's lines, read again by the same voice. Click ▶ on a line to start there; tick **Đọc thêm câu đúng sau câu sai** to hear each correction right after your sentence. Typed answers are read by the voice too. The last 20 conversations and their recordings stay in this browser; **Xoá** removes one.
- **🔄 Diễn lại** plays a finished conversation again: the partner says the same lines (no AI needed), you answer again, faster and with the corrected sentences. It compares each answer with last time.
- **Nói tự nhiên hơn** (Claude only, on the summary) shows how a native speaker would say up to four of your correct sentences.
- **Sổ câu sai** keeps the corrected sentences, sorted by kind of mistake. When one kind comes up three times, **Luyện lỗi này** writes six new sentences on it. Say the right one from memory; correct answers come back after 1, 3, 7, 16, 35, then 60 days.
- An unfinished conversation can be continued for a day (**Tiếp tục cuộc trước**), also after a reload.

Progress, corrections and your own situations are saved in this browser, with a backup on this Mac (see Data). The page is `talk.js` (conversation), `talk-review.js` (corrections, progress, own situations), `talk-check.js` (microphone check), `talk-drill.js` (reflex drill), `talk-replay.js` (listening again), `talk-redo.js` (playing it again), `talk-help.js` (words and translations), `talk-better.js` (natural versions, kinds of mistakes), `talk-burst.js` (phrase drill), `talk-pattern.js` (patterns and numbers), `talk-second.js` (second opinion on an answer), `talk-ask.js` (you ask the questions), `talk-round.js` (describing a word), `talk-retell.js` (three rounds), `talk-stat.js` (today and progress), `talk-voice.js` (voices), `talk-backup.js` (backup), `talk-logic.js` (pure functions), `talk-local.js` (goal check and correction guard for the local model), `talk-scenarios.js` (the situations) and `talk.css`. Test the logic with `node --test tests/talk/` and the scenarios with `node tests/content/check.mjs`; `JUDGE=paste node tests/content/check.mjs --judge B` and `node tests/content/fix.mjs test paste` measure the local model (needs Ollama, a few minutes); `tests/content/second.mjs` measures the second opinion and `tests/content/partner.mjs` plays the partner on Claude; both use your Claude quota. `node tests/talk-audio/measure.js` measures how exactly the start and end of speech are found, with voices of the Mac that are not played aloud.

To check the tab in Safari's engine, with `python3 serve.py 8951` running (needs Xcode's command line tools; about a minute; silent, no window, no microphone, no AI call): `swiftc -O tests/webkit/wk.swift -o "$TMPDIR/wk" && for t in smoke smoke-drills smoke-round; do SETUP=tests/webkit/fake.js "$TMPDIR/wk" http://localhost:8951/ tests/webkit/$t.js & done; wait`. The first opens every pane, holds one conversation with a simulated voice and plays a recording back, the others go through the exercises; each ends with `SMOKE OK` and exit code 0; console errors make it fail. The top of `wk.swift` says how to write more scripts (clicks, keys, pictures, dark mode, reloads).

`serve.py` answers `/api/talk`:

- **Claude** (Sonnet), through the `claude` command (Claude Code) and its login on this Mac. It runs with no tools or settings and saves no session. What you say is sent to Anthropic as text and counts toward that account's usage. Two processes are kept ready so replies start in about 1.5 to 2 s; they use about 260 MB each and stop after 5 idle minutes. If the login has expired, run `claude auth login`; the server notices by itself.
- **A local Ollama model** (`ollama pull gemma3:4b`) when Claude can't answer. It stays on this Mac but corrects less reliably. Force it with `SHADOW_TALK_ENGINE=ollama`; choose the model with `SHADOW_TALK_MODEL=name:tag`.

Test the server with `python3 -m unittest tests.test_serve` (stubs only, no login or network).

### Exact sentence cuts: `tools/shadow-align` (any browser, Safari included)

YouTube's transcript only says at which whole second each line starts, so without help the app has to guess where a sentence ends inside a line. `shadow-align` measures it instead, on your Mac:

```bash
tools/shadow-align "https://www.youtube.com/watch?v=VIDEO_ID"
```

1. It downloads the video's sound with `yt-dlp`.
2. `whisper-cli` (whisper.cpp, model large-v3-turbo) finds when every word is spoken. Its own transcript is only used for timing.
3. It measures the sound and lists every pause and every short gap between words.
4. It copies the result to the clipboard and opens Shadow Studio on that video. Press `⌘V` anywhere on the page (or paste it into the transcript box).

The app then matches those times to the transcript you already loaded (a whisper word only counts if it is the same word, in order, inside its caption line's time). Every dictation, phrase, sentence, paragraph and shadowing cut is placed inside a real pause or, in fluent speech, at the quietest gap between two words, and the extra "Phát thêm cuối câu" time is not added. If the video has no transcript yet, whisper's words become the transcript (without punctuation). Results are kept per video in this browser.

Needs `brew install yt-dlp ffmpeg whisper-cpp`. The first run downloads the whisper model (~550 MB) to `~/.cache/shadow-studio` unless `SHADOW_WHISPER_MODEL` points to a model you have. A 28-minute video takes about 3–4 minutes on an M-series Mac. Downloaded sound and whisper output stay in `~/.cache/shadow-studio/<video id>` so a second run is instant.

Checked on two whole videos ("English easy practice", 28 min, and "Sarah", 57 min): every cut clip was transcribed again by whisper and its edges compared with the neighbouring clips. Real cut errors (a word of the next sentence heard at the end of this one, or a last word heard at the start of the next one): dictation 0/298 and 2/689, sentences 0/289 and 1/508, shadowing 0/273 and 0/440, phrases 4/365. The rest of the mismatches were whisper mishearing or dropping a short first word: those clips start in silence right before the speech. The remaining errors are in fluent speech with no gap between the two words, or where the transcript differs from what is said.

### Install the extension (Brave, Chrome or Edge)

1. Open `brave://extensions` (or `chrome://extensions`, `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose the `shadow-studio/extension` folder.
4. Reload Shadow Studio. A box saying "Đang tự lấy transcript…" appears when you open a video without one.

The extension only runs on `localhost`, `127.0.0.1` and `nguyen187.github.io` pages and only reads `www.youtube.com`. Videos with no transcript on YouTube show an error, and you can still paste by hand.

Brave can record and play back your voice, but it has no speech recognition, so shadowing scores need Chrome or Edge.

`←` `→` change sentence. The speed button cycles through 0.5×, 0.75×, 1× and 1.25×.

The sentence list on the right colours each word of a sentence you've done: green right, orange close, red wrong or missed. Dictation shows your first try, shadowing your best try.

## Data

**Backup.** Safari deletes what a page saved when you don't open it for 7 days of use. So on `localhost`, `serve.py` keeps a copy in `~/Library/Application Support/Shadow Studio/backup` (another folder: `SHADOW_BACKUP_DIR`): a few seconds after each change, one folder per browser, plus the last version of each of the last 14 days and copies from before a big loss. When a browser has no progress and a copy exists, the Hội thoại tab offers to restore it. **Sao lưu** there lists all copies, and downloads or restores a file. Voice recordings are not backed up.

Everything is saved in the browser's localStorage: the transcript and best score per sentence for each video, and practice minutes per day. Recordings are saved in the browser's IndexedDB, so they survive a reload; **↺ Làm lại từ đầu** deletes them for that video. **Nghe lại cả buổi** plays every saved recording of the video, including ones from earlier days.
