# Thai translation review

Generated 2026-10-08. The Thai texts are AI-drafted; nothing here has been reviewed unless marked.

How to review: fill in the **Status** column of each row you checked, then run `pnpm i18n:review-apply`.

- `OK`: the current translation is correct.
- `FIX`: it needs a change; write the full new text in **Correct translation** (keep every `{{placeholder}}` exactly).
- `UNSURE`: not sure; the row comes back in the next export. Say why in **Notes**.
- empty: not reviewed yet.

Do not change the Key, English or Term columns. Mode: `translate`, `transliterate` (write the English sound in local script) or `keep` (leave the English word).

## Glossary

| Term | English | Current translation | Mode | Status | Correct translation | Notes |
|---|---|---|---|---|---|---|
| chat | chat | แชต | transliterate |  |  | Common loanword in both languages. |
| model | model | โมเดล | transliterate |  |  | AI model. |
| provider | provider | ผู้ให้บริการ | translate |  |  | Ollama or LM Studio. |
| system prompt | system prompt | System prompt | keep |  |  | Technical term, usually left in English. |
| prompt | prompt | prompt | keep |  |  |  |
| temperature | temperature | Temperature | keep |  |  | Model setting; English is common. |
| token | token | token | keep |  |  | Shown as tok/s. |
| context | context | context | keep |  |  | As in context length / context window. |
| Markdown | Markdown | Markdown | keep |  |  | Product name of a format. |
| streaming | streaming | กำลังตอบ | translate |  |  | Shown while a reply is being written. |
| regenerate | regenerate | สร้างคำตอบใหม่ | translate |  |  |  |
| share | share | แชร์ | translate |  |  | Thai usually uses the loanword. |
| export | export | ส่งออก | translate |  |  |  |
| import | import | นำเข้า | translate |  |  |  |
| tag | tag | แท็ก | transliterate |  |  |  |
| pin | pin | ปักหมุด | translate |  |  |  |
| settings | settings | การตั้งค่า | translate |  |  |  |
| voice | voice | เสียง | translate |  |  |  |
| transcribe | transcribe | ถอดเสียง | translate |  |  | Speech to text. |
| read aloud | read aloud | อ่านออกเสียง | translate |  |  | Text to speech. |
| microphone | microphone | ไมโครโฟน | transliterate |  |  | Short form: ໄມ / ไมค์. |
| GPU | GPU | GPU | keep |  |  |  |
| CPU | CPU | CPU | keep |  |  |  |
| VRAM | VRAM | VRAM | keep |  |  |  |
| RAM | RAM | RAM | keep |  |  |  |
| Ollama | Ollama | Ollama | keep |  |  | Product name. |
| LM Studio | LM Studio | LM Studio | keep |  |  | Product name. |
| Hugging Face | Hugging Face | Hugging Face | keep |  |  | Product name. |
| download | download | ดาวน์โหลด | transliterate |  |  |  |
| backup | backup | ไฟล์สำรอง | translate |  |  |  |
| data folder | data folder | โฟลเดอร์ข้อมูล | translate |  |  |  |

## Strings

| Priority | Key | Context | English | Current translation | Status | Correct translation | Notes |
|---|---|---|---|---|---|---|---|
| P1 | app.name | App name · button · max 26 | Local LLM Studio | Local LLM Studio |  |  |  |
| P1 | chat.emptyBody | Chat page, header and empty state · message · max 240 | Choose a provider and model on the right, then type a message. Every chat is saved on this computer. | เลือกผู้ให้บริการและโมเดลทางขวา แล้วพิมพ์ข้อความ ทุกแชตจะถูกบันทึกไว้ในเครื่องนี้ |  |  |  |
| P1 | chat.emptyTitle | Chat page, header and empty state · heading · max 40 | Start a conversation | เริ่มการสนทนา |  |  |  |
| P1 | chatList.count | Chat list (left column) · button · max 24 | {{count}} chats | {{count}} แชต |  |  |  |
| P1 | chatList.empty | Chat list (left column) · label · max 61 | No chats yet. Start one with New chat. | ยังไม่มีแชต กด แชตใหม่ เพื่อเริ่ม |  |  |  |
| P1 | chatList.export | Chat list (left column) · button · max 20 | Export | ส่งออก |  |  |  |
| P1 | chatList.groups.older | Chat list (left column) · button · max 20 | Older | ก่อนหน้านี้ |  |  |  |
| P1 | chatList.groups.pinned | Chat list (left column) · button · max 20 | Pinned | ปักหมุด |  |  |  |
| P1 | chatList.groups.thisWeek | Chat list (left column) · button · max 20 | This week | สัปดาห์นี้ |  |  |  |
| P1 | chatList.groups.today | Chat list (left column) · button · max 20 | Today | วันนี้ |  |  |  |
| P1 | chatList.import | Chat list (left column) · button · max 20 | Import | นำเข้า |  |  |  |
| P1 | chatList.label | Chat list (left column) · aria · max 80 | Chats | รายการแชต |  |  |  |
| P1 | chatList.newChat | Chat list (left column) · button · max 20 | New chat | แชตใหม่ |  |  |  |
| P1 | chatList.search | Chat list (left column) · placeholder · max 80 | Search all chats | ค้นหาในทุกแชต |  |  |  |
| P1 | chat.providerDown | Chat page, header and empty state · label · max 42 | {{provider}} not reachable | เชื่อมต่อ {{provider}} ไม่ได้ |  |  |  |
| P1 | chat.providerOk | Chat page, header and empty state · button · max 36 | {{provider}} connected | เชื่อมต่อ {{provider}} แล้ว |  |  |  |
| P1 | chat.untitled | Chat page, header and empty state · heading · max 40 | New chat | แชตใหม่ |  |  |  |
| P1 | common.cancel | Buttons and labels used everywhere · button · max 20 | Cancel | ยกเลิก |  |  |  |
| P1 | common.copied | Buttons and labels used everywhere · button · max 20 | Copied | คัดลอกแล้ว |  |  |  |
| P1 | common.copy | Buttons and labels used everywhere · button · max 20 | Copy | คัดลอก |  |  |  |
| P1 | common.copyFailed | Buttons and labels used everywhere · button · max 20 | Copy failed | คัดลอกไม่สำเร็จ |  |  |  |
| P1 | common.dismiss | Buttons and labels used everywhere · button · max 20 | Dismiss | ปิด |  |  |  |
| P1 | common.loading | Buttons and labels used everywhere · button · max 20 | Loading… | กำลังโหลด… |  |  |  |
| P1 | common.notAvailable | Buttons and labels used everywhere · button · max 21 | Not available | ไม่พร้อมใช้งาน |  |  |  |
| P1 | common.retry | Buttons and labels used everywhere · button · max 20 | Retry | ลองอีกครั้ง |  |  |  |
| P1 | common.save | Buttons and labels used everywhere · button · max 20 | Save | บันทึก |  |  |  |
| P1 | composer.label | Chat page, message box · aria · max 80 | Message | ข้อความ |  |  |  |
| P1 | composer.placeholder | Chat page, message box · placeholder · max 93 | Type a message. Enter to send, Shift+Enter for a new line. | พิมพ์ข้อความ กด Enter เพื่อส่ง, Shift+Enter เพื่อขึ้นบรรทัดใหม่ |  |  |  |
| P1 | composer.send | Chat page, message box · button · max 20 | Send | ส่ง |  |  |  |
| P1 | errors.AUDIO_EMPTY | Error banners and messages · error · max 240 | No sound was recorded. Try again and speak a little longer. | ไม่ได้ยินเสียง ลองใหม่และพูดนานขึ้นอีกนิด |  |  |  |
| P1 | errors.CHAT_NOT_FOUND | Error banners and messages · error · max 240 | This chat no longer exists. | ไม่พบแชตนี้แล้ว |  |  |  |
| P1 | errors.HOST_NOT_ALLOWED | Error banners and messages · error · max 240 | {{host}} is not a local address. Use localhost or 127.0.0.1, or add the host to HOST_ALLOWLIST in .env. | {{host}} ไม่ใช่ที่อยู่ในเครื่องนี้ ใช้ localhost หรือ 127.0.0.1 หรือเพิ่มโฮสต์ใน HOST_ALLOWLIST ในไฟล์ .env |  |  |  |
| P1 | errors.IMPORT_INVALID | Error banners and messages · error · max 240 | This file is not a chat export this app can read. Use a JSON file exported from this app or from the old logger. | ไฟล์นี้ไม่ใช่ไฟล์ส่งออกแชตที่แอปอ่านได้ ใช้ไฟล์ JSON ที่ส่งออกจากแอปนี้หรือจากโปรแกรมบันทึกเดิม |  |  |  |
| P1 | errors.INVALID_BASE_URL | Error banners and messages · error · max 240 | "{{url}}" is not a valid address. Use a form like http://localhost:11434. | "{{url}}" ไม่ใช่ที่อยู่ที่ถูกต้อง ใช้รูปแบบเช่น http://localhost:11434 |  |  |  |
| P1 | errors.MESSAGE_NOT_FOUND | Error banners and messages · error · max 240 | This message no longer exists. | ไม่พบข้อความนี้แล้ว |  |  |  |
| P1 | errors.MIC_DENIED | Error banners and messages · error · max 240 | The microphone is blocked. Allow microphone access for this app, then press Speak again. | ไมโครโฟนถูกบล็อก อนุญาตให้แอปนี้ใช้ไมโครโฟน แล้วกดพูดอีกครั้ง |  |  |  |
| P1 | errors.MIC_FAILED | Error banners and messages · error · max 240 | The microphone could not be started. Check that no other app is using it. | เปิดไมโครโฟนไม่ได้ ตรวจสอบว่าไม่มีโปรแกรมอื่นใช้อยู่ |  |  |  |
| P1 | errors.MIC_NOT_FOUND | Error banners and messages · error · max 240 | No microphone was found. Connect one, then press Speak again. | ไม่พบไมโครโฟน เสียบไมโครโฟน แล้วกดพูดอีกครั้ง |  |  |  |
| P1 | errors.MODEL_NOT_FOUND | Error banners and messages · error · max 240 | Model {{model}} is not installed in {{provider}}. Choose another model or download it. | ยังไม่ได้ติดตั้งโมเดล {{model}} ใน {{provider}} เลือกโมเดลอื่นหรือดาวน์โหลดก่อน |  |  |  |
| P1 | errors.NETWORK | Error banners and messages · error · max 240 | Cannot reach the app server. Check that it is running, then try again. | เชื่อมต่อเซิร์ฟเวอร์ของแอปไม่ได้ ตรวจสอบว่าเปิดอยู่ แล้วลองอีกครั้ง |  |  |  |
| P1 | errors.NO_MODEL_SELECTED | Error banners and messages · error · max 240 | Choose a model in the panel on the right before sending. | เลือกโมเดลในแผงด้านขวาก่อนส่งข้อความ |  |  |  |
| P1 | errors.NOTHING_SELECTED | Error banners and messages · error · max 240 | Select at least one message to share. | เลือกอย่างน้อยหนึ่งข้อความเพื่อแชร์ |  |  |  |
| P1 | errors.PROVIDER_HTTP_ERROR | Error banners and messages · error · max 240 | {{provider}} returned an error. Try again, or check the {{provider}} app. | {{provider}} แจ้งข้อผิดพลาด ลองอีกครั้ง หรือตรวจสอบในโปรแกรม {{provider}} |  |  |  |
| P1 | errors.PROVIDER_UNREACHABLE | Error banners and messages · error · max 240 | Cannot reach {{provider}} at {{url}}. Check that {{provider}} is running, then try again. | เชื่อมต่อ {{provider}} ที่ {{url}} ไม่ได้ ตรวจสอบว่า {{provider}} เปิดอยู่ แล้วลองอีกครั้ง |  |  |  |
| P1 | errors.QUESTION_REQUIRED | Error banners and messages · error · max 240 | Enter the question. | กรุณาใส่คำถาม |  |  |  |
| P1 | errors.STREAM_FAILED | Error banners and messages · error · max 240 | The reply could not be read. Try again. | อ่านคำตอบไม่ได้ ลองอีกครั้ง |  |  |  |
| P1 | errors.TRANSCRIBE_FAILED | Error banners and messages · error · max 240 | Speech could not be turned into text. Try again, or choose a smaller speech recognition size in Settings. | แปลงเสียงเป็นข้อความไม่ได้ ลองอีกครั้ง หรือเลือกขนาดโมเดลถอดเสียงที่เล็กลงในการตั้งค่า |  |  |  |
| P1 | errors.TTS_FAILED | Error banners and messages · error · max 240 | The reply could not be read aloud. Try again. | อ่านคำตอบออกเสียงไม่ได้ ลองอีกครั้ง |  |  |  |
| P1 | errors.TTS_NO_VOICE | Error banners and messages · error · max 240 | No {{language}} voice is installed in Windows. Add one in Settings > Time & language > Speech. | Windows ยังไม่มีเสียง{{language}} เพิ่มได้ที่ การตั้งค่า > เวลาและภาษา > คำพูด |  |  |  |
| P1 | errors.UNKNOWN | Error banners and messages · error · max 240 | Something went wrong (code {{code}}). Try again. | เกิดข้อผิดพลาด (รหัส {{code}}) ลองอีกครั้ง |  |  |  |
| P1 | errors.VOICE_EXTRA_MISSING | Error banners and messages · error · max 240 | Speech features are not installed. Run this in llm-backend, then restart the app: | ยังไม่ได้ติดตั้งส่วนเสียง รันคำสั่งนี้ใน llm-backend แล้วเปิดแอปใหม่: |  |  |  |
| P1 | errors.VOICE_MODEL_MISSING | Error banners and messages · error · max 240 | The speech model is not downloaded yet. | ยังไม่ได้ดาวน์โหลดโมเดลเสียง |  |  |  |
| P1 | message.chooseModel | Chat page, message and its buttons · button · max 20 | Choose model | เลือกโมเดล |  |  |  |
| P1 | message.copyMarkdown | Chat page, message and its buttons · button · max 26 | Copy as Markdown | คัดลอกเป็น Markdown |  |  |  |
| P1 | message.editAndResend | Chat page, message and its buttons · button · max 24 | Edit and resend | แก้ไขแล้วส่งใหม่ |  |  |  |
| P1 | message.editLabel | Chat page, message and its buttons · aria · max 80 | Edit message | แก้ไขข้อความ |  |  |  |
| P1 | message.interrupted | Chat page, message and its buttons · message · max 240 | This reply was interrupted when the app closed, so the text is incomplete. | คำตอบนี้ถูกตัดเพราะแอปปิดไประหว่างตอบ ข้อความจึงไม่ครบ |  |  |  |
| P1 | message.nextVersion | Chat page, message and its buttons · button · max 20 | Next version | เวอร์ชันถัดไป |  |  |  |
| P1 | message.prevVersion | Chat page, message and its buttons · button · max 26 | Previous version | เวอร์ชันก่อนหน้า |  |  |  |
| P1 | message.saveAndSend | Chat page, message and its buttons · button · max 21 | Save and send | บันทึกแล้วส่ง |  |  |  |
| P1 | message.seconds | Chat page, message and its buttons · button · max 20 | {{value}} s | {{value}} วินาที |  |  |  |
| P1 | message.stop | Chat page, message and its buttons · button · max 20 | Stop | หยุด |  |  |  |
| P1 | message.stopped | Chat page, message and its buttons · button · max 20 | Stopped | หยุดแล้ว |  |  |  |
| P1 | message.streaming | Chat page, message and its buttons · button · max 20 | Streaming | กำลังตอบ |  |  |  |
| P1 | message.thinking | Chat page, message and its buttons · button · max 20 | Thinking… | กำลังคิด… |  |  |  |
| P1 | message.tokensPerSec | Chat page, message and its buttons · button · max 24 | {{value}} tok/s | {{value}} tok/s |  |  |  |
| P1 | message.versionOf | Chat page, message and its buttons · button · max 31 | {{index}}/{{count}} | {{index}}/{{count}} |  |  |  |
| P1 | message.versions | Chat page, message and its buttons · button · max 20 | Versions | เวอร์ชัน |  |  |  |
| P1 | nav.chat | Left icon rail · button · max 20 | Chat | แชต |  |  |  |
| P1 | nav.main | Left icon rail · button · max 24 | Main navigation | เมนูหลัก |  |  |  |
| P1 | nav.review | Left icon rail · button · max 23 | Review answers | ตรวจคำตอบ |  |  |  |
| P1 | nav.settings | Left icon rail · button · max 20 | Settings | การตั้งค่า |  |  |  |
| P1 | providers.lmstudio | Provider names · button · max 20 | LM Studio | LM Studio |  |  |  |
| P1 | providers.ollama | Provider names · button · max 20 | Ollama | Ollama |  |  |  |
| P1 | review.bad | Review answers page / rating and correction under a chat answer · button · max 20 | Bad answer | คำตอบไม่ดี |  |  |  |
| P1 | review.correct | Review answers page / rating and correction under a chat answer · button · max 29 | Correct the answer | แก้คำตอบ |  |  |  |
| P1 | review.correctAnswer | Review answers page / rating and correction under a chat answer · button · max 23 | Correct answer | คำตอบที่ถูกต้อง |  |  |  |
| P1 | review.corrected | Review answers page / rating and correction under a chat answer · button · max 20 | Corrected | แก้แล้ว |  |  |  |
| P1 | review.editCorrection | Review answers page / rating and correction under a chat answer · button · max 24 | Edit correction | แก้ไขคำตอบที่แก้ |  |  |  |
| P1 | review.editorHint | Review answers page / rating and correction under a chat answer · tooltip · max 168 | When a similar question is asked in a chat that uses corrected answers, the model sees this answer first. | เมื่อมีคำถามคล้ายกันในแชทที่เปิดใช้คำตอบที่แก้แล้ว โมเดลจะเห็นคำตอบนี้ก่อนตอบ |  |  |  |
| P1 | review.good | Review answers page / rating and correction under a chat answer · button · max 20 | Good answer | คำตอบดี |  |  |  |
| P1 | review.kind | Review answers page / rating and correction under a chat answer · button · max 20 | Problem | ปัญหา |  |  |  |
| P1 | review.kinds.other | Review answers page / rating and correction under a chat answer · button · max 20 | Other | อื่นๆ |  |  |  |
| P1 | review.kinds.wrong_answer | Review answers page / rating and correction under a chat answer · button · max 20 | Wrong answer | ตอบผิด |  |  |  |
| P1 | review.kinds.wrong_translation | Review answers page / rating and correction under a chat answer · button · max 28 | Wrong translation | แปลผิด |  |  |  |
| P1 | review.note | Review answers page / rating and correction under a chat answer · button · max 24 | Note (optional) | หมายเหตุ (ไม่บังคับ) |  |  |  |
| P1 | review.notePlaceholder | Review answers page / rating and correction under a chat answer · placeholder · max 80 | Why it was wrong | ผิดเพราะอะไร |  |  |  |
| P1 | review.rating | Review answers page / rating and correction under a chat answer · button · max 26 | Rate this answer | ให้คะแนนคำตอบนี้ |  |  |  |
| P1 | review.saveCorrection | Review answers page / rating and correction under a chat answer · button · max 24 | Save correction | บันทึกคำตอบที่แก้ |  |  |  |
| P1 | review.used | Review answers page / rating and correction under a chat answer · label · max 42 | Used {{count}} corrections | ใช้คำตอบที่แก้แล้ว {{count}} ข้อ |  |  |  |
| P1 | review.usedHint | Review answers page / rating and correction under a chat answer · tooltip · max 125 | Corrected answers to similar questions were given to the model for this reply. | ส่งคำตอบที่แก้แล้วของคำถามที่คล้ายกันให้โมเดลดูก่อนตอบข้อนี้ |  |  |  |
| P1 | review.useInChat | Review answers page / rating and correction under a chat answer · button · max 34 | Use corrected answers | ใช้คำตอบที่แก้แล้ว |  |  |  |
| P1 | review.useInChatHint | Review answers page / rating and correction under a chat answer · tooltip · max 120 | Shows the model your corrections to similar questions. | ให้โมเดลเห็นคำตอบที่คุณแก้ไว้สำหรับคำถามที่คล้ายกัน |  |  |  |
| P1 | status.autosaveDb | Status bar (bottom) · label · max 45 | Auto-save on (database only) | บันทึกอัตโนมัติ (ฐานข้อมูลเท่านั้น) |  |  |  |
| P1 | status.autosaveFiles | Status bar (bottom) · label · max 53 | Auto-save on (database and files) | บันทึกอัตโนมัติ (ฐานข้อมูลและไฟล์) |  |  |  |
| P1 | status.backendDown | Status bar (bottom) · label · max 40 | App server not reachable | เชื่อมต่อเซิร์ฟเวอร์ของแอปไม่ได้ |  |  |  |
| P1 | status.backendOk | Status bar (bottom) · button · max 29 | App server running | เซิร์ฟเวอร์ของแอปทำงานอยู่ |  |  |  |
| P1 | status.checking | Status bar (bottom) · button · max 20 | Checking… | กำลังตรวจสอบ… |  |  |  |
| P1 | status.label | Status bar (bottom) · aria · max 80 | Status | สถานะ |  |  |  |
| P1 | status.loaded | Status bar (bottom) · button · max 28 | Loaded: {{model}} | โหลดอยู่: {{model}} |  |  |  |
| P1 | status.loadedNone | Status bar (bottom) · button · max 20 | Loaded: none | โหลดอยู่: ไม่มี |  |  |  |
| P1 | status.loadedUnsupported | Status bar (bottom) · label · max 82 | {{provider}} does not report which model is loaded. | {{provider}} ไม่แจ้งว่าโหลดโมเดลใดอยู่ |  |  |  |
| P1 | status.ram | Status bar (bottom) · button · max 20 | RAM | RAM |  |  |  |
| P1 | status.usedOf | Status bar (bottom) · label · max 40 | {{used}} / {{total}} GB | {{used}} / {{total}} GB |  |  |  |
| P1 | status.voice | Status bar (bottom) · button · max 28 | Voice: {{device}} | เสียง: {{device}} |  |  |  |
| P1 | status.vram | Status bar (bottom) · button · max 20 | VRAM | VRAM |  |  |  |
| P1 | voice.autoSend | Chat page voice controls / Settings > Voice · button · max 31 | Send after speaking | ส่งทันทีหลังพูด |  |  |  |
| P1 | voice.clickToStart | Chat page voice controls / Settings > Voice · label · max 53 | Click anywhere to start listening | คลิกที่ใดก็ได้เพื่อเริ่มฟัง |  |  |  |
| P1 | voice.escHint | Chat page voice controls / Settings > Voice · tooltip · max 120 | Esc stops speech | Esc หยุดเสียงอ่าน |  |  |  |
| P1 | voice.hearing | Chat page voice controls / Settings > Voice · button · max 20 | Hearing you… | กำลังได้ยิน… |  |  |  |
| P1 | voice.langs.auto | Chat page voice controls / Settings > Voice · option · max 40 | Auto | อัตโนมัติ |  |  |  |
| P1 | voice.langs.en | Chat page voice controls / Settings > Voice · option · max 40 | English | English |  |  |  |
| P1 | voice.langs.lo | Chat page voice controls / Settings > Voice · option · max 40 | ລາວ (Lao) | ລາວ (ลาว) |  |  |  |
| P1 | voice.langs.th | Chat page voice controls / Settings > Voice · option · max 40 | ไทย (Thai) | ไทย |  |  |  |
| P1 | voice.language | Chat page voice controls / Settings > Voice · button · max 23 | Voice language | ภาษาที่พูด |  |  |  |
| P1 | voice.listening | Chat page voice controls / Settings > Voice · button · max 20 | Listening… | กำลังฟัง… |  |  |  |
| P1 | voice.micLevel | Chat page voice controls / Settings > Voice · button · max 26 | Microphone level | ระดับเสียงไมโครโฟน |  |  |  |
| P1 | voice.micLevelHint | Chat page voice controls / Settings > Voice · tooltip · max 184 | Speech counts once the bar passes the mark. If it never does, raise the microphone level in Windows sound settings. | จะนับว่าเป็นเสียงพูดเมื่อแถบเลยขีด ถ้าไม่เคยเลยขีด ให้เพิ่มระดับไมโครโฟนในการตั้งค่าเสียงของ Windows |  |  |  |
| P1 | voice.micMode | Chat page voice controls / Settings > Voice · button · max 20 | Mic | ไมค์ |  |  |  |
| P1 | voice.modes.always | Chat page voice controls / Settings > Voice · option · max 50 | Conversation (always listening) | สนทนาต่อเนื่อง (เปิดไมค์ค้างไว้) |  |  |  |
| P1 | voice.modes.press | Chat page voice controls / Settings > Voice · option · max 58 | Press to speak (click again to send) | กดแล้วพูด (กดอีกครั้งเพื่อส่ง) |  |  |  |
| P1 | voice.pausedReply | Chat page voice controls / Settings > Voice · button · max 36 | Waiting for the reply… | รอคำตอบ… |  |  |  |
| P1 | voice.pausedSpeaking | Chat page voice controls / Settings > Voice · label · max 45 | Reading aloud… (Esc to skip) | กำลังอ่าน… (Esc เพื่อข้าม) |  |  |  |
| P1 | voice.readAloud | Chat page voice controls / Settings > Voice · button · max 29 | Read replies aloud | อ่านคำตอบออกเสียง |  |  |  |
| P1 | voice.readAloudOne | Chat page voice controls / Settings > Voice · button · max 20 | Read aloud | อ่านออกเสียง |  |  |  |
| P1 | voice.sendNow | Chat page voice controls / Settings > Voice · label · max 71 | Click to send what you said now (Ctrl+Space) | คลิกเพื่อส่งสิ่งที่พูดทันที (Ctrl+Space) |  |  |  |
| P1 | voice.sensitivities.high | Chat page voice controls / Settings > Voice · option · max 47 | High (quiet room, soft voice) | สูง (ห้องเงียบ พูดเบา) |  |  |  |
| P1 | voice.sensitivities.low | Chat page voice controls / Settings > Voice · option · max 40 | Low (noisy room) | ต่ำ (ห้องมีเสียงรบกวน) |  |  |  |
| P1 | voice.sensitivities.medium | Chat page voice controls / Settings > Voice · option · max 40 | Medium | กลาง |  |  |  |
| P1 | voice.sensitivity | Chat page voice controls / Settings > Voice · button · max 20 | Sensitivity | ความไวไมค์ |  |  |  |
| P1 | voice.speak | Chat page voice controls / Settings > Voice · button · max 20 | Speak | พูด |  |  |  |
| P1 | voice.startListening | Chat page voice controls / Settings > Voice · button · max 24 | Start listening | เริ่มฟัง |  |  |  |
| P1 | voice.stopListening | Chat page voice controls / Settings > Voice · label · max 58 | Click to stop listening (Ctrl+Space) | คลิกเพื่อหยุดฟัง (Ctrl+Space) |  |  |  |
| P1 | voice.stopRecording | Chat page voice controls / Settings > Voice · button · max 23 | Stop recording | หยุดอัด |  |  |  |
| P1 | voice.transcribing | Chat page voice controls / Settings > Voice · button · max 21 | Transcribing… | กำลังถอดเสียง… |  |  |  |
| P2 | chatMenu.delete | Chat list, … menu of a chat · button · max 20 | Delete | ลบ |  |  |  |
| P2 | chatMenu.exportJson | Chat list, … menu of a chat · button · max 23 | Export as JSON | ส่งออกเป็น JSON |  |  |  |
| P2 | chatMenu.exportMd | Chat list, … menu of a chat · button · max 29 | Export as Markdown | ส่งออกเป็น Markdown |  |  |  |
| P2 | chatMenu.label | Chat list, … menu of a chat · aria · max 80 | Actions for {{title}} | การทำงานสำหรับ {{title}} |  |  |  |
| P2 | chatMenu.pin | Chat list, … menu of a chat · button · max 20 | Pin | ปักหมุด |  |  |  |
| P2 | chatMenu.rename | Chat list, … menu of a chat · button · max 20 | Rename | เปลี่ยนชื่อ |  |  |  |
| P2 | chatMenu.share | Chat list, … menu of a chat · button · max 20 | Share | แชร์ |  |  |  |
| P2 | chatMenu.tags | Chat list, … menu of a chat · button · max 20 | Edit tags | แก้ไขแท็ก |  |  |  |
| P2 | chatMenu.unpin | Chat list, … menu of a chat · button · max 20 | Unpin | เลิกปักหมุด |  |  |  |
| P2 | dialogs.deleteBody | Dialogs: rename, tags, delete · message · max 240 | "{{title}}" and all its messages will be deleted from this computer. This cannot be undone. | "{{title}}" และข้อความทั้งหมดจะถูกลบออกจากเครื่องนี้ และกู้คืนไม่ได้ |  |  |  |
| P2 | dialogs.deleteConfirm | Dialogs: rename, tags, delete · button · max 20 | Delete | ลบ |  |  |  |
| P2 | dialogs.deleteTitle | Dialogs: rename, tags, delete · heading · max 40 | Delete this chat? | ลบแชตนี้ไหม? |  |  |  |
| P2 | dialogs.renameLabel | Dialogs: rename, tags, delete · aria · max 80 | Chat name | ชื่อแชต |  |  |  |
| P2 | dialogs.renameTitle | Dialogs: rename, tags, delete · heading · max 40 | Rename chat | เปลี่ยนชื่อแชต |  |  |  |
| P2 | dialogs.tagRemove | Dialogs: rename, tags, delete · button · max 29 | Remove tag {{tag}} | ลบแท็ก {{tag}} |  |  |  |
| P2 | dialogs.tagsCurrent | Dialogs: rename, tags, delete · button · max 28 | Tags on this chat | แท็กของแชตนี้ |  |  |  |
| P2 | dialogs.tagsHint | Dialogs: rename, tags, delete · tooltip · max 120 | Press Enter to add a tag. | กด Enter เพื่อเพิ่มแท็ก |  |  |  |
| P2 | dialogs.tagsNone | Dialogs: rename, tags, delete · button · max 20 | No tags yet. | ยังไม่มีแท็ก |  |  |  |
| P2 | dialogs.tagsPlaceholder | Dialogs: rename, tags, delete · placeholder · max 80 | Add a tag | เพิ่มแท็ก |  |  |  |
| P2 | dialogs.tagsTitle | Dialogs: rename, tags, delete · heading · max 40 | Edit tags | แก้ไขแท็ก |  |  |  |
| P2 | io.exportAll | Chat list, Import and Export · button · max 26 | All chats (JSON) | ทุกแชต (JSON) |  |  |  |
| P2 | io.exportThisJson | Chat list, Import and Export · button · max 26 | This chat (JSON) | แชตนี้ (JSON) |  |  |  |
| P2 | io.exportThisMd | Chat list, Import and Export · button · max 32 | This chat (Markdown) | แชตนี้ (Markdown) |  |  |  |
| P2 | io.imported | Chat list, Import and Export · label · max 95 | Imported {{count}} chats, skipped {{skipped}} already here. | นำเข้า {{count}} แชต ข้าม {{skipped}} แชตที่มีอยู่แล้ว |  |  |  |
| P2 | io.importLabel | Chat list, Import and Export · aria · max 80 | Import chats from a JSON file | นำเข้าแชตจากไฟล์ JSON |  |  |  |
| P2 | panel.contextLength | Chat settings panel (right column) · button · max 23 | Context length | ความยาว context |  |  |  |
| P2 | panel.contextLimitUnknown | Chat settings panel (right column) · label · max 106 | Limit not known. Set a context length to see how full the chat is. | ไม่ทราบขีดจำกัด ตั้งความยาว context เพื่อดูว่าแชตใกล้เต็มแค่ไหน |  |  |  |
| P2 | panel.contextNear | Chat settings panel (right column) · label · max 98 | Nearing the limit. Start a new chat to keep answers accurate. | ใกล้ถึงขีดจำกัดแล้ว เริ่มแชตใหม่เพื่อให้คำตอบยังแม่นยำ |  |  |  |
| P2 | panel.contextOver | Chat settings panel (right column) · label · max 103 | Over the limit. The model no longer sees the start of this chat. | เกินขีดจำกัดแล้ว โมเดลมองไม่เห็นช่วงต้นของแชตนี้ |  |  |  |
| P2 | panel.contextSetOnLoad | Chat settings panel (right column) · message · max 240 | {{provider}} sets this when the model is loaded. Change it in {{provider}}. | {{provider}} กำหนดค่านี้ตอนโหลดโมเดล ให้เปลี่ยนใน {{provider}} |  |  |  |
| P2 | panel.contextUsed | Chat settings panel (right column) · button · max 20 | Context used | context ที่ใช้ไป |  |  |  |
| P2 | panel.default | Chat settings panel (right column) · button · max 20 | Default | ค่าเริ่มต้น |  |  |  |
| P2 | panel.empty | Chat settings panel (right column) · label · max 72 | Create or open a chat to change its settings. | สร้างหรือเปิดแชตเพื่อปรับการตั้งค่า |  |  |  |
| P2 | panel.label | Chat settings panel (right column) · aria · max 80 | Chat settings | การตั้งค่าแชต |  |  |  |
| P2 | panel.maxTokens | Chat settings panel (right column) · button · max 20 | Max tokens | Max tokens |  |  |  |
| P2 | panel.model | Chat settings panel (right column) · button · max 20 | Model | โมเดล |  |  |  |
| P2 | panel.noModels | Chat settings panel (right column) · label · max 100 | No models found in {{provider}}. Download a model there first. | ไม่พบโมเดลใน {{provider}} ให้ดาวน์โหลดโมเดลในโปรแกรมนั้นก่อน |  |  |  |
| P2 | panel.provider | Chat settings panel (right column) · button · max 20 | Provider | ผู้ให้บริการ |  |  |  |
| P2 | panel.refreshModels | Chat settings panel (right column) · button · max 29 | Refresh model list | โหลดรายการโมเดลใหม่ |  |  |  |
| P2 | panel.selectModel | Chat settings panel (right column) · button · max 23 | Choose a model | เลือกโมเดล |  |  |  |
| P2 | panel.systemHint | Chat settings panel (right column) · tooltip · max 120 | Used for new messages in this chat; new chats start with it. | ใช้กับข้อความใหม่ในแชตนี้ และแชตใหม่จะเริ่มด้วยข้อความนี้ |  |  |  |
| P2 | panel.systemPrompt | Chat settings panel (right column) · button · max 21 | System prompt | System prompt |  |  |  |
| P2 | panel.temperature | Chat settings panel (right column) · button · max 20 | Temperature | Temperature |  |  |  |
| P2 | panel.title | Chat settings panel (right column) · heading · max 40 | This chat | แชตนี้ |  |  |  |
| P2 | panel.unsaved | Chat settings panel (right column) · label · max 69 | Not saved yet (Ctrl+Enter or click outside) | ยังไม่ได้บันทึก (Ctrl+Enter หรือคลิกนอกช่อง) |  |  |  |
| P2 | panel.useDefault | Chat settings panel (right column) · button · max 20 | Use default | ใช้ค่าเริ่มต้น |  |  |  |
| P2 | review.add | Review answers page / rating and correction under a chat answer · button · max 23 | Add correction | เพิ่มคำตอบที่แก้ |  |  |  |
| P2 | review.addTitle | Review answers page / rating and correction under a chat answer · heading · max 40 | New correction | คำตอบที่แก้ใหม่ |  |  |  |
| P2 | review.allKinds | Review answers page / rating and correction under a chat answer · button · max 20 | All problems | ทุกปัญหา |  |  |  |
| P2 | review.chatDeleted | Review answers page / rating and correction under a chat answer · button · max 20 | Chat deleted | แชทถูกลบแล้ว |  |  |  |
| P2 | review.confirmDelete | Review answers page / rating and correction under a chat answer · button · max 24 | Delete for good | ยืนยันลบ |  |  |  |
| P2 | review.correctionsEmpty | Review answers page / rating and correction under a chat answer · label · max 40 | No corrected answers yet. | ยังไม่มีคำตอบที่แก้แล้ว |  |  |  |
| P2 | review.delete | Review answers page / rating and correction under a chat answer · button · max 20 | Delete | ลบ |  |  |  |
| P2 | review.edit | Review answers page / rating and correction under a chat answer · button · max 20 | Edit | แก้ไข |  |  |  |
| P2 | review.enabled | Review answers page / rating and correction under a chat answer · button · max 28 | Use when chatting | ใช้ตอนแชท |  |  |  |
| P2 | review.export.body | Review answers page / rating and correction under a chat answer · message · max 240 | One conversation per line in chat-message format, for fine-tuning tools such as Unsloth. The file is saved on this PC only. | หนึ่งบรรทัดต่อหนึ่งบทสนทนาในรูปแบบ chat-message สำหรับเครื่องมือ fine-tune เช่น Unsloth ไฟล์จะบันทึกไว้ในเครื่องนี้เท่านั้น |  |  |  |
| P2 | review.export.button | Review answers page / rating and correction under a chat answer · button · max 20 | Export JSONL | ส่งออก JSONL |  |  |  |
| P2 | review.export.corrections | Review answers page / rating and correction under a chat answer · label · max 79 | Corrected answers (only those used when chatting) | คำตอบที่แก้แล้ว (เฉพาะที่เปิดใช้) |  |  |  |
| P2 | review.export.done | Review answers page / rating and correction under a chat answer · label · max 45 | Exported {{count}} examples. | ส่งออก {{count}} ตัวอย่างแล้ว |  |  |  |
| P2 | review.export.from | Review answers page / rating and correction under a chat answer · button · max 20 | From | ตั้งแต่ |  |  |  |
| P2 | review.export.include | Review answers page / rating and correction under a chat answer · button · max 20 | Include | รวม |  |  |  |
| P2 | review.export.includeSystem | Review answers page / rating and correction under a chat answer · label · max 52 | Include the chat's system prompt | รวม System prompt ของแชท |  |  |  |
| P2 | review.export.nothing | Review answers page / rating and correction under a chat answer · label · max 48 | Nothing matches these options. | ไม่มีข้อมูลตรงกับตัวเลือกนี้ |  |  |  |
| P2 | review.export.redact | Review answers page / rating and correction under a chat answer · label · max 103 | Hide emails, phone numbers and 13-digit ID numbers (best effort) | ซ่อนอีเมล เบอร์โทร และเลขบัตรประชาชน 13 หลัก (เท่าที่ทำได้) |  |  |  |
| P2 | review.export.thumbsUp | Review answers page / rating and correction under a chat answer · label · max 80 | Answers rated 👍, with the conversation before them | คำตอบที่ได้ 👍 พร้อมบทสนทนาก่อนหน้า |  |  |  |
| P2 | review.export.title | Review answers page / rating and correction under a chat answer · heading · max 45 | Export training data (JSONL) | ส่งออกข้อมูล train (JSONL) |  |  |  |
| P2 | review.export.to | Review answers page / rating and correction under a chat answer · button · max 20 | To | ถึง |  |  |  |
| P2 | review.export.warning | Review answers page / rating and correction under a chat answer · message · max 240 | Hiding is not guaranteed: unusual formats can be missed. Check the file before you use or share it. | การซ่อนไม่รับประกัน รูปแบบที่แปลกอาจหลุดได้ ตรวจไฟล์ก่อนนำไปใช้หรือส่งต่อ |  |  |  |
| P2 | review.intro | Review answers page / rating and correction under a chat answer · message · max 412 | Local models do not learn from chats on their own. Rate answers and write the right answer for wrong ones: the app shows those corrections to the model when a similar question comes up. You can also export them to train (fine-tune) a model outside this app. | โมเดลในเครื่องไม่ได้เรียนรู้จากการแชทเอง ให้คะแนนคำตอบและเขียนคำตอบที่ถูกสำหรับคำตอบที่ผิด แล้วแอปจะส่งคำตอบที่แก้แล้วให้โมเดลดูเมื่อมีคำถามคล้ายกัน คุณยังส่งออกข้อมูลนี้ไป train (fine-tune) โมเดลนอกแอปได้ด้วย |  |  |  |
| P2 | review.modelAnswer | Review answers page / rating and correction under a chat answer · button · max 23 | Model's answer | คำตอบของโมเดล |  |  |  |
| P2 | review.notWrong | Review answers page / rating and correction under a chat answer · button · max 20 | Not wrong | ไม่ผิด |  |  |  |
| P2 | review.off | Review answers page / rating and correction under a chat answer · button · max 20 | Not used | ไม่ได้ใช้ |  |  |  |
| P2 | review.originalAnswer | Review answers page / rating and correction under a chat answer · label · max 40 | Model's original answer | คำตอบเดิมของโมเดล |  |  |  |
| P2 | review.question | Review answers page / rating and correction under a chat answer · button · max 20 | Question | คำถาม |  |  |  |
| P2 | review.queueEmpty | Review answers page / rating and correction under a chat answer · label · max 98 | No answers waiting. Answers you mark 👎 in a chat appear here. | ไม่มีคำตอบที่รอแก้ คำตอบที่คุณกด 👎 ในแชทจะมาแสดงที่นี่ |  |  |  |
| P2 | review.search | Review answers page / rating and correction under a chat answer · button · max 29 | Search corrections | ค้นหาคำตอบที่แก้ |  |  |  |
| P2 | review.tabs.corrections | Review answers page / rating and correction under a chat answer · button · max 28 | Corrected answers | คำตอบที่แก้แล้ว |  |  |  |
| P2 | review.tabs.export | Review answers page / rating and correction under a chat answer · button · max 31 | Export for training | ส่งออกเพื่อ train |  |  |  |
| P2 | review.tabs.queue | Review answers page / rating and correction under a chat answer · button · max 36 | To correct ({{count}}) | รอแก้ ({{count}}) |  |  |  |
| P2 | review.title | Review answers page / rating and correction under a chat answer · heading · max 40 | Review answers | ตรวจคำตอบ |  |  |  |
| P2 | search.count | Chat list, search results · button · max 28 | {{count}} results | พบ {{count}} รายการ |  |  |  |
| P2 | search.inTitle | Chat list, search results · heading · max 40 | Chat title | ชื่อแชต |  |  |  |
| P2 | search.results | Chat list, search results · button · max 23 | Search results | ผลการค้นหา |  |  |  |
| P2 | search.role.assistant | Chat list, search results · button · max 20 | Model | โมเดล |  |  |  |
| P2 | search.role.user | Chat list, search results · button · max 20 | You | คุณ |  |  |  |
| P2 | settings.data | Settings page · button · max 20 | Data | ข้อมูล |  |  |  |
| P2 | settings.draft | Settings page · button · max 28 | Draft translation | คำแปลฉบับร่าง |  |  |  |
| P2 | settings.draftHint | Settings page · tooltip · max 120 | This translation was drafted with AI and has not been reviewed yet. | คำแปลนี้ร่างด้วย AI และยังไม่ได้ตรวจทาน |  |  |  |
| P2 | settings.folder | Settings page · button · max 20 | Folder | โฟลเดอร์ |  |  |  |
| P2 | settings.interface | Settings page · button · max 20 | Interface | การแสดงผล |  |  |  |
| P2 | settings.language | Settings page · button · max 20 | Language | ภาษา |  |  |  |
| P2 | settings.lmstudioUrl | Settings page · button · max 28 | LM Studio address | ที่อยู่ LM Studio |  |  |  |
| P2 | settings.localOnly | Settings page · label · max 55 | Only local addresses are accepted. | รับเฉพาะที่อยู่ในเครื่องนี้เท่านั้น |  |  |  |
| P2 | settings.ollamaUrl | Settings page · button · max 23 | Ollama address | ที่อยู่ Ollama |  |  |  |
| P2 | settings.providers | Settings page · button · max 20 | Providers | ผู้ให้บริการ |  |  |  |
| P2 | settings.saved | Settings page · button · max 20 | Saved | บันทึกแล้ว |  |  |  |
| P2 | settings.saveToFiles | Settings page · button · max 31 | Save chats to files | บันทึกแชตเป็นไฟล์ |  |  |  |
| P2 | settings.saveToFilesHint | Settings page · tooltip · max 120 | Keep a .json and .md copy in chat_logs/ | เก็บสำเนา .json และ .md ไว้ใน chat_logs/ |  |  |  |
| P2 | settings.theme | Settings page · button · max 20 | Theme | ธีม |  |  |  |
| P2 | settings.themes.dark | Settings page · option · max 40 | Dark | มืด |  |  |  |
| P2 | settings.themes.light | Settings page · option · max 40 | Light | สว่าง |  |  |  |
| P2 | settings.themes.system | Settings page · option · max 40 | Follow system | ตามระบบ |  |  |  |
| P2 | settings.title | Settings page · heading · max 40 | Settings | การตั้งค่า |  |  |  |
| P2 | share.copyMarkdown | Share dialog · button · max 26 | Copy as Markdown | คัดลอกเป็น Markdown |  |  |  |
| P2 | share.format | Share dialog · button · max 20 | Format | รูปแบบ |  |  |  |
| P2 | share.html | Share dialog · button · max 26 | Web page (.html) | หน้าเว็บ (.html) |  |  |  |
| P2 | share.htmlHint | Share dialog · tooltip · max 120 | Opens in any browser, works offline | เปิดได้ในทุกเบราว์เซอร์ ใช้งานแบบออฟไลน์ได้ |  |  |  |
| P2 | share.include | Share dialog · button · max 24 | What to include | สิ่งที่จะรวม |  |  |  |
| P2 | share.md | Share dialog · button · max 23 | Markdown (.md) | Markdown (.md) |  |  |  |
| P2 | share.meta | Share dialog · button · max 34 | Model names and times | ชื่อโมเดลและเวลา |  |  |  |
| P2 | share.pick | Share dialog · button · max 31 | Messages to include | ข้อความที่จะรวม |  |  |  |
| P2 | share.pickHint | Share dialog · tooltip · max 120 | Tick the messages you want to share. | ติ๊กเลือกข้อความที่ต้องการแชร์ |  |  |  |
| P2 | share.preview | Share dialog · button · max 20 | Preview | ตัวอย่าง |  |  |  |
| P2 | share.redact | Share dialog · label · max 85 | Try to hide emails, phone numbers and Thai ID numbers | พยายามซ่อนอีเมล เบอร์โทรศัพท์ และเลขบัตรประชาชนไทย |  |  |  |
| P2 | share.redactWarning | Share dialog · message · max 240 | Hiding personal data is best effort and not guaranteed. Open the file and check it before you send it. | การซ่อนข้อมูลส่วนตัวทำได้เท่าที่ทำได้ ไม่รับประกันว่าครบ เปิดไฟล์ตรวจดูก่อนส่ง |  |  |  |
| P2 | share.save | Share dialog · button · max 20 | Save file | บันทึกไฟล์ |  |  |  |
| P2 | share.selected | Share dialog · label · max 47 | Selected messages ({{count}}) | ข้อความที่เลือก ({{count}}) |  |  |  |
| P2 | share.subtitle | Share dialog · heading · max 111 | Creates a file you can send. Nothing is uploaded and no link is made. | สร้างไฟล์ที่ส่งต่อได้ ไม่มีการอัปโหลดและไม่สร้างลิงก์ |  |  |  |
| P2 | share.system | Share dialog · button · max 21 | System prompt | System prompt |  |  |  |
| P2 | share.title | Share dialog · heading · max 40 | Share this chat | แชร์แชตนี้ |  |  |  |
| P2 | share.versions | Share dialog · button · max 34 | Other answer versions | คำตอบเวอร์ชันอื่น |  |  |  |
| P2 | share.whole | Share dialog · button · max 20 | Whole chat | ทั้งแชต |  |  |  |
| P2 | voice.cpu | Chat page voice controls / Settings > Voice · button · max 20 | CPU | CPU |  |  |  |
| P2 | voice.download | Chat page voice controls / Settings > Voice · button · max 28 | Download {{name}} | ดาวน์โหลด{{name}} |  |  |  |
| P2 | voice.downloaded | Chat page voice controls / Settings > Voice · button · max 36 | {{name}} is downloaded | ดาวน์โหลด{{name}}แล้ว |  |  |  |
| P2 | voice.downloadHint | Chat page voice controls / Settings > Voice · tooltip · max 124 | Downloads from Hugging Face into the app's data folder. Nothing else is sent. | ดาวน์โหลดจาก Hugging Face ลงโฟลเดอร์ข้อมูลของแอป ไม่ส่งข้อมูลอื่นออกไป |  |  |  |
| P2 | voice.downloading | Chat page voice controls / Settings > Voice · label · max 74 | Downloading {{name}}: {{done}} of {{total}} GB | กำลังดาวน์โหลด{{name}}: {{done}} จาก {{total}} GB |  |  |  |
| P2 | voice.fallback.CUDA_FAILED | Chat page voice controls / Settings > Voice · message · max 240 | The GPU could not run speech recognition, so the CPU is used. See README: GPU fallback. | การ์ดจอถอดเสียงไม่ได้ จึงใช้ CPU ดู README หัวข้อ GPU fallback |  |  |  |
| P2 | voice.fallback.NO_NVIDIA_GPU | Chat page voice controls / Settings > Voice · label · max 64 | No NVIDIA GPU found, so the CPU is used. | ไม่พบการ์ดจอ NVIDIA จึงใช้ CPU |  |  |  |
| P2 | voice.fallback.VRAM_LOW | Chat page voice controls / Settings > Voice · label · max 103 | Not enough free VRAM next to the chat model, so the CPU is used. | VRAM เหลือไม่พอเมื่อมีโมเดลแชตโหลดอยู่ จึงใช้ CPU |  |  |  |
| P2 | voice.freeSpace | Chat page voice controls / Settings > Voice · button · max 28 | {{free}} GB free. | พื้นที่ว่าง {{free}} GB |  |  |  |
| P2 | voice.gpu | Chat page voice controls / Settings > Voice · button · max 20 | GPU | GPU |  |  |  |
| P2 | voice.idle | Chat page voice controls / Settings > Voice · button · max 28 | Unload after idle | ปล่อยหน่วยความจำเมื่อไม่ได้ใช้ |  |  |  |
| P2 | voice.laoVoice | Chat page voice controls / Settings > Voice · button · max 20 | Lao voice | เสียงภาษาลาว |  |  |  |
| P2 | voice.minutes | Chat page voice controls / Settings > Voice · button · max 28 | {{count}} minutes | {{count}} นาที |  |  |  |
| P2 | voice.never | Chat page voice controls / Settings > Voice · button · max 20 | Never | ไม่ปล่อย |  |  |  |
| P2 | voice.notLoaded | Chat page voice controls / Settings > Voice · button · max 20 | not loaded | ยังไม่ได้โหลด |  |  |  |
| P2 | voice.runningOn | Chat page voice controls / Settings > Voice · button · max 20 | Running on | ทำงานบน |  |  |  |
| P2 | voice.shortcut | Chat page voice controls / Settings > Voice · label · max 58 | Ctrl+Space starts or stops recording | Ctrl+Space เริ่มหรือหยุดอัดเสียง |  |  |  |
| P2 | voice.size | Chat page voice controls / Settings > Voice · label · max 40 | Speech recognition size | ขนาดโมเดลถอดเสียง |  |  |  |
| P2 | voice.title | Chat page voice controls / Settings > Voice · heading · max 40 | Voice | เสียง |  |  |  |
| P2 | voice.ttsModel | Chat page voice controls / Settings > Voice · button · max 24 | Lao voice model | โมเดลเสียงภาษาลาว |  |  |  |
| P2 | voice.vramUsed | Chat page voice controls / Settings > Voice · label · max 40 | uses about {{gb}} GB VRAM | ใช้ VRAM ประมาณ {{gb}} GB |  |  |  |
| P2 | voice.whisperModel | Chat page voice controls / Settings > Voice · button · max 34 | speech model {{size}} | โมเดลถอดเสียง {{size}} |  |  |  |
| P3 | dataFolder.change | Settings > Data folder dialog · button · max 21 | Change folder | เปลี่ยนโฟลเดอร์ |  |  |  |
| P3 | dataFolder.drive | Settings > Data folder dialog · button · max 20 | Drive | ไดรฟ์ |  |  |  |
| P3 | dataFolder.driveOption | Settings > Data folder dialog · label · max 69 | {{drive}}  {{free}} GB free of {{total}} GB | {{drive}}  ว่าง {{free}} GB จาก {{total}} GB |  |  |  |
| P3 | dataFolder.folder | Settings > Data folder dialog · button · max 20 | Folder | โฟลเดอร์ |  |  |  |
| P3 | dataFolder.fromEnv | Settings > Data folder dialog · label · max 109 | This folder is set by DATA_DIR in llm-backend\\.env. Change it there. | โฟลเดอร์นี้กำหนดด้วย DATA_DIR ใน llm-backend\\.env ให้เปลี่ยนที่นั่น |  |  |  |
| P3 | dataFolder.move | Settings > Data folder dialog · label · max 42 | Move my current data there | ย้ายข้อมูลปัจจุบันไปที่นั่นด้วย |  |  |  |
| P3 | dataFolder.moveHint | Settings > Data folder dialog · tooltip · max 130 | Copied when the app starts next time. The old folder is kept until you delete it. | จะคัดลอกตอนเปิดแอปครั้งถัดไป โฟลเดอร์เดิมจะยังอยู่จนกว่าคุณจะลบเอง |  |  |  |
| P3 | dataFolder.restart | Settings > Data folder dialog · label · max 64 | Restart the app to start using {{path}}. | เปิดแอปใหม่เพื่อเริ่มใช้ {{path}} |  |  |  |
| P3 | dataFolder.save | Settings > Data folder dialog · button · max 24 | Use this folder | ใช้โฟลเดอร์นี้ |  |  |  |
| P3 | dataFolder.subtitle | Settings > Data folder dialog · heading · max 108 | Chats, chat_logs, backups and voice models are kept in this folder. | แชต, chat_logs, ไฟล์สำรอง และโมเดลเสียงเก็บอยู่ในโฟลเดอร์นี้ |  |  |  |
| P3 | dataFolder.title | Settings > Data folder dialog · heading · max 40 | Move app data | ย้ายข้อมูลของแอป |  |  |  |
| P3 | errors.AUDIO_TOO_LARGE | Error banners and messages · error · max 240 | The recording is too long. Record a shorter message. | เสียงที่อัดยาวเกินไป ลองอัดให้สั้นลง |  |  |  |
| P3 | errors.CANNOT_EDIT | Error banners and messages · error · max 240 | Only your own messages can be edited. | แก้ไขได้เฉพาะข้อความของคุณเท่านั้น |  |  |  |
| P3 | errors.CANNOT_REGENERATE | Error banners and messages · error · max 240 | Only replies from the model can be regenerated. | สร้างคำตอบใหม่ได้เฉพาะข้อความที่โมเดลตอบเท่านั้น |  |  |  |
| P3 | errors.CORRECTION_NOT_FOUND | Error banners and messages · error · max 240 | This correction no longer exists. | ไม่พบคำตอบที่แก้นี้แล้ว |  |  |  |
| P3 | errors.DATA_DIR_FROM_ENV | Error banners and messages · error · max 240 | The data folder is set by DATA_DIR in .env, so it cannot be changed here. | โฟลเดอร์ข้อมูลถูกกำหนดด้วย DATA_DIR ในไฟล์ .env จึงเปลี่ยนที่นี่ไม่ได้ |  |  |  |
| P3 | errors.DATA_DIR_INVALID | Error banners and messages · error · max 240 | "{{path}}" is not a full folder path. Use a form like E:\\LocalLLMStudio. | "{{path}}" ไม่ใช่ที่อยู่โฟลเดอร์แบบเต็ม ใช้รูปแบบเช่น E:\\LocalLLMStudio |  |  |  |
| P3 | errors.DATA_DIR_NESTED | Error banners and messages · error · max 240 | The new folder cannot be inside the current one, or the other way round. | โฟลเดอร์ใหม่อยู่ในโฟลเดอร์เดิมไม่ได้ และกลับกันก็ไม่ได้ |  |  |  |
| P3 | errors.DATA_DIR_NOT_WRITABLE | Error banners and messages · error · max 240 | The app cannot write to {{path}}. Choose another folder. | แอปเขียนไฟล์ลงใน {{path}} ไม่ได้ ให้เลือกโฟลเดอร์อื่น |  |  |  |
| P3 | errors.DATA_DIR_SAME | Error banners and messages · error · max 240 | This is already the data folder. | นี่คือโฟลเดอร์ข้อมูลที่ใช้อยู่แล้ว |  |  |  |
| P3 | errors.DISK_SPACE_LOW | Error banners and messages · error · max 240 | Not enough free disk space for this download. | พื้นที่ดิสก์ไม่พอสำหรับการดาวน์โหลดนี้ |  |  |  |
| P3 | errors.DOWNLOAD_FAILED | Error banners and messages · error · max 240 | The download failed. Check the internet connection, then try again. | ดาวน์โหลดไม่สำเร็จ ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง |  |  |  |
| P3 | errors.FORBIDDEN_ORIGIN | Error banners and messages · error · max 344 | The app server refused this request because it did not come from the app's own address. Open http://127.0.0.1:8765, or, when using the dev server (port 5173), start the backend with DEV_ORIGIN=http://localhost:5173. | เซิร์ฟเวอร์ของแอปปฏิเสธคำขอนี้ เพราะไม่ได้มาจากที่อยู่ของแอปเอง ให้เปิด http://127.0.0.1:8765 หรือถ้าใช้ dev server (พอร์ต 5173) ให้เปิด backend พร้อม DEV_ORIGIN=http://localhost:5173 |  |  |  |
| P3 | errors.IMPORT_TOO_LARGE | Error banners and messages · error · max 240 | This file is too large to import. | ไฟล์ใหญ่เกินกว่าจะนำเข้าได้ |  |  |  |
| P3 | errors.INVALID_DATE_RANGE | Error banners and messages · error · max 240 | The start date is after the end date. | วันที่เริ่มอยู่หลังวันที่สิ้นสุด |  |  |  |
| P3 | errors.INVALID_FORMAT | Error banners and messages · error · max 240 | This file format is not supported. | ไม่รองรับรูปแบบไฟล์นี้ |  |  |  |
| P3 | errors.INVALID_PARAM | Error banners and messages · error · max 240 | The value for {{key}} is out of range. | ค่าของ {{key}} อยู่นอกช่วงที่รับได้ |  |  |  |
| P3 | errors.INVALID_SETTING | Error banners and messages · error · max 240 | The value for {{key}} is not valid. | ค่าของ {{key}} ไม่ถูกต้อง |  |  |  |
| P3 | errors.INVALID_TAG | Error banners and messages · error · max 240 | A tag can be at most 40 characters. | แท็กยาวได้ไม่เกิน 40 ตัวอักษร |  |  |  |
| P3 | errors.NOT_AN_ANSWER | Error banners and messages · error · max 240 | Only the model's answers can be rated or corrected. | ให้คะแนนหรือแก้ได้เฉพาะคำตอบของโมเดล |  |  |  |
| P3 | errors.NOT_FOUND | Error banners and messages · error · max 240 | The app could not find what was requested. | แอปไม่พบสิ่งที่ร้องขอ |  |  |  |
| P3 | errors.NOT_SUPPORTED | Error banners and messages · error · max 240 | {{provider}} does not support this action. | {{provider}} ไม่รองรับการทำงานนี้ |  |  |  |
| P3 | errors.TTS_EMPTY | Error banners and messages · error · max 240 | There is no text to read aloud. | ไม่มีข้อความให้อ่านออกเสียง |  |  |  |
| P3 | errors.TTS_UROMAN_REQUIRED | Error banners and messages · error · max 240 | The Lao voice needs the uroman package. Run "pip install uroman" in llm-backend, then restart the app. | เสียงภาษาลาวต้องใช้แพ็กเกจ uroman รัน "pip install uroman" ใน llm-backend แล้วเปิดแอปใหม่ |  |  |  |
| P3 | errors.UNKNOWN_PROVIDER | Error banners and messages · error · max 240 | Unknown provider {{provider}}. | ไม่รู้จักผู้ให้บริการ {{provider}} |  |  |  |
| P3 | errors.UNKNOWN_SETTING | Error banners and messages · error · max 240 | The setting {{key}} does not exist. | ไม่มีการตั้งค่า {{key}} |  |  |  |
| P3 | languages.en | Language names (Settings, voice language) · option · max 40 | English | English |  |  |  |
| P3 | languages.lo | Language names (Settings, voice language) · option · max 40 | ລາວ (Lao) | ລາວ (Lao) |  |  |  |
| P3 | languages.th | Language names (Settings, voice language) · option · max 40 | ไทย (Thai) | ไทย (Thai) |  |  |  |
| P3 | system.copySpecs | Settings > System card · button · max 20 | Copy specs | คัดลอกสเปก |  |  |  |
| P3 | system.coresThreads | Settings > System card · label · max 58 | {{cores}} cores, {{threads}} threads | {{cores}} คอร์, {{threads}} เธรด |  |  |  |
| P3 | system.cpu | Settings > System card · button · max 20 | Processor | หน่วยประมวลผล |  |  |  |
| P3 | system.disk.data | Settings > System card · button · max 29 | Storage (app data) | พื้นที่ (ข้อมูลแอป) |  |  |  |
| P3 | system.diskFree | Settings > System card · label · max 68 | {{drive}} {{free}} GB free of {{total}} GB | {{drive}} ว่าง {{free}} GB จาก {{total}} GB |  |  |  |
| P3 | system.disk.lmstudio | Settings > System card · label · max 42 | Storage (LM Studio models) | พื้นที่ (โมเดล LM Studio) |  |  |  |
| P3 | system.disk.ollama | Settings > System card · label · max 40 | Storage (Ollama models) | พื้นที่ (โมเดล Ollama) |  |  |  |
| P3 | system.graphics | Settings > System card · button · max 20 | Graphics | การ์ดจอ |  |  |  |
| P3 | system.hint | Settings > System card · tooltip · max 120 | A value that cannot be read shows "Not available" with the reason. | ค่าที่อ่านไม่ได้จะแสดง "ไม่พร้อมใช้งาน" พร้อมเหตุผล |  |  |  |
| P3 | system.inUse | Settings > System card · button · max 31 | {{percent}}% in use | ใช้อยู่ {{percent}}% |  |  |  |
| P3 | system.memory | Settings > System card · button · max 20 | Memory | หน่วยความจำ |  |  |  |
| P3 | system.reasons.NO_NVIDIA_GPU | Settings > System card · label · max 47 | no NVIDIA GPU or driver found | ไม่พบการ์ดจอหรือไดรเวอร์ NVIDIA |  |  |  |
| P3 | system.reasons.NOT_LOADED | Settings > System card · button · max 20 | not loaded | ยังไม่ได้โหลด |  |  |  |
| P3 | system.reasons.NVML_ERROR | Settings > System card · label · max 52 | the NVIDIA driver did not answer | ไดรเวอร์ NVIDIA ไม่ตอบสนอง |  |  |  |
| P3 | system.reasons.NVML_MISSING | Settings > System card · label · max 52 | the GPU library is not installed | ยังไม่ได้ติดตั้งไลบรารีสำหรับการ์ดจอ |  |  |  |
| P3 | system.reasons.READ_FAILED | Settings > System card · button · max 28 | could not be read | อ่านค่าไม่ได้ |  |  |  |
| P3 | system.temperature | Settings > System card · button · max 20 | {{value}} °C | {{value}} °C |  |  |  |
| P3 | system.title | Settings > System card · heading · max 40 | System | ระบบ |  |  |  |
| P3 | system.unknownName | Settings > System card · button · max 21 | Unknown model | ไม่ทราบรุ่น |  |  |  |
| P3 | system.usedOfGB | Settings > System card · label · max 50 | {{used}} of {{total}} GB in use | ใช้อยู่ {{used}} จาก {{total}} GB |  |  |  |
| P3 | system.vramOf | Settings > System card · label · max 47 | {{used}} of {{total}} GB VRAM | VRAM {{used}} จาก {{total}} GB |  |  |  |
