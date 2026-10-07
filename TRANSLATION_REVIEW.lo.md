# Lao translation review

Generated 2026-10-08. The Lao texts are AI-drafted; nothing here has been reviewed unless marked.

How to review: fill in the **Status** column of each row you checked, then run `pnpm i18n:review-apply`.

- `OK`: the current translation is correct.
- `FIX`: it needs a change; write the full new text in **Correct translation** (keep every `{{placeholder}}` exactly).
- `UNSURE`: not sure; the row comes back in the next export. Say why in **Notes**.
- empty: not reviewed yet.

Do not change the Key, English or Term columns. Mode: `translate`, `transliterate` (write the English sound in local script) or `keep` (leave the English word).

## Glossary

| Term | English | Current translation | Mode | Status | Correct translation | Notes |
|---|---|---|---|---|---|---|
| chat | chat | ແຊັດ | transliterate |  |  | Common loanword in both languages. |
| model | model | ໂມເດວ | transliterate |  |  | AI model. |
| provider | provider | ຜູ້ໃຫ້ບໍລິການ | translate |  |  | Ollama or LM Studio. |
| system prompt | system prompt | System prompt | keep |  |  | Technical term, usually left in English. |
| prompt | prompt | prompt | keep |  |  |  |
| temperature | temperature | Temperature | keep |  |  | Model setting; English is common. |
| token | token | token | keep |  |  | Shown as tok/s. |
| context | context | context | keep |  |  | As in context length / context window. |
| Markdown | Markdown | Markdown | keep |  |  | Product name of a format. |
| streaming | streaming | ກຳລັງຕອບ | translate |  |  | Shown while a reply is being written. |
| regenerate | regenerate | ສ້າງຄຳຕອບໃໝ່ | translate |  |  |  |
| share | share | ແບ່ງປັນ | translate |  |  | Thai usually uses the loanword. |
| export | export | ສົ່ງອອກ | translate |  |  |  |
| import | import | ນຳເຂົ້າ | translate |  |  |  |
| tag | tag | ແທັກ | transliterate |  |  |  |
| pin | pin | ປັກໝຸດ | translate |  |  |  |
| settings | settings | ການຕັ້ງຄ່າ | translate |  |  |  |
| voice | voice | ສຽງ | translate |  |  |  |
| transcribe | transcribe | ຖອດສຽງ | translate |  |  | Speech to text. |
| read aloud | read aloud | ອ່ານອອກສຽງ | translate |  |  | Text to speech. |
| microphone | microphone | ໄມໂຄຣໂຟນ | transliterate |  |  | Short form: ໄມ / ไมค์. |
| GPU | GPU | GPU | keep |  |  |  |
| CPU | CPU | CPU | keep |  |  |  |
| VRAM | VRAM | VRAM | keep |  |  |  |
| RAM | RAM | RAM | keep |  |  |  |
| Ollama | Ollama | Ollama | keep |  |  | Product name. |
| LM Studio | LM Studio | LM Studio | keep |  |  | Product name. |
| Hugging Face | Hugging Face | Hugging Face | keep |  |  | Product name. |
| download | download | ດາວໂຫຼດ | transliterate |  |  |  |
| backup | backup | ໄຟລ໌ສຳຮອງ | translate |  |  |  |
| data folder | data folder | ໂຟນເດີຂໍ້ມູນ | translate |  |  |  |

## Strings

| Priority | Key | Context | English | Current translation | Status | Correct translation | Notes |
|---|---|---|---|---|---|---|---|
| P1 | app.name | App name · button · max 26 | Local LLM Studio | Local LLM Studio |  |  |  |
| P1 | chat.emptyBody | Chat page, header and empty state · message · max 240 | Choose a provider and model on the right, then type a message. Every chat is saved on this computer. | ເລືອກຜູ້ໃຫ້ບໍລິການ ແລະ ໂມເດວທາງຂວາ ແລ້ວພິມຂໍ້ຄວາມ ທຸກແຊັດຈະຖືກບັນທຶກໄວ້ໃນເຄື່ອງນີ້ |  |  |  |
| P1 | chat.emptyTitle | Chat page, header and empty state · heading · max 40 | Start a conversation | ເລີ່ມການສົນທະນາ |  |  |  |
| P1 | chatList.count | Chat list (left column) · button · max 24 | {{count}} chats | {{count}} ແຊັດ |  |  |  |
| P1 | chatList.empty | Chat list (left column) · label · max 61 | No chats yet. Start one with New chat. | ຍັງບໍ່ມີແຊັດ ກົດ ແຊັດໃໝ່ ເພື່ອເລີ່ມ |  |  |  |
| P1 | chatList.export | Chat list (left column) · button · max 20 | Export | ສົ່ງອອກ |  |  |  |
| P1 | chatList.groups.older | Chat list (left column) · button · max 20 | Older | ກ່ອນໜ້ານີ້ |  |  |  |
| P1 | chatList.groups.pinned | Chat list (left column) · button · max 20 | Pinned | ປັກໝຸດ |  |  |  |
| P1 | chatList.groups.thisWeek | Chat list (left column) · button · max 20 | This week | ອາທິດນີ້ |  |  |  |
| P1 | chatList.groups.today | Chat list (left column) · button · max 20 | Today | ມື້ນີ້ |  |  |  |
| P1 | chatList.import | Chat list (left column) · button · max 20 | Import | ນຳເຂົ້າ |  |  |  |
| P1 | chatList.label | Chat list (left column) · aria · max 80 | Chats | ລາຍການແຊັດ |  |  |  |
| P1 | chatList.newChat | Chat list (left column) · button · max 20 | New chat | ແຊັດໃໝ່ |  |  |  |
| P1 | chatList.search | Chat list (left column) · placeholder · max 80 | Search all chats | ຄົ້ນຫາໃນທຸກແຊັດ |  |  |  |
| P1 | chat.providerDown | Chat page, header and empty state · label · max 42 | {{provider}} not reachable | ເຊື່ອມຕໍ່ {{provider}} ບໍ່ໄດ້ |  |  |  |
| P1 | chat.providerOk | Chat page, header and empty state · button · max 36 | {{provider}} connected | ເຊື່ອມຕໍ່ {{provider}} ແລ້ວ |  |  |  |
| P1 | chat.untitled | Chat page, header and empty state · heading · max 40 | New chat | ແຊັດໃໝ່ |  |  |  |
| P1 | common.cancel | Buttons and labels used everywhere · button · max 20 | Cancel | ຍົກເລີກ |  |  |  |
| P1 | common.copied | Buttons and labels used everywhere · button · max 20 | Copied | ສຳເນົາແລ້ວ |  |  |  |
| P1 | common.copy | Buttons and labels used everywhere · button · max 20 | Copy | ສຳເນົາ |  |  |  |
| P1 | common.copyFailed | Buttons and labels used everywhere · button · max 20 | Copy failed | ສຳເນົາບໍ່ສຳເລັດ |  |  |  |
| P1 | common.dismiss | Buttons and labels used everywhere · button · max 20 | Dismiss | ປິດ |  |  |  |
| P1 | common.loading | Buttons and labels used everywhere · button · max 20 | Loading… | ກຳລັງໂຫຼດ… |  |  |  |
| P1 | common.notAvailable | Buttons and labels used everywhere · button · max 21 | Not available | ບໍ່ມີຂໍ້ມູນ |  |  |  |
| P1 | common.retry | Buttons and labels used everywhere · button · max 20 | Retry | ລອງໃໝ່ |  |  |  |
| P1 | common.save | Buttons and labels used everywhere · button · max 20 | Save | ບັນທຶກ |  |  |  |
| P1 | composer.label | Chat page, message box · aria · max 80 | Message | ຂໍ້ຄວາມ |  |  |  |
| P1 | composer.placeholder | Chat page, message box · placeholder · max 93 | Type a message. Enter to send, Shift+Enter for a new line. | ພິມຂໍ້ຄວາມ ກົດ Enter ເພື່ອສົ່ງ, Shift+Enter ເພື່ອຂຶ້ນແຖວໃໝ່ |  |  |  |
| P1 | composer.send | Chat page, message box · button · max 20 | Send | ສົ່ງ |  |  |  |
| P1 | errors.AUDIO_EMPTY | Error banners and messages · error · max 240 | No sound was recorded. Try again and speak a little longer. | ບໍ່ໄດ້ຍິນສຽງ ລອງໃໝ່ ແລະ ເວົ້າດົນຂຶ້ນອີກໜ້ອຍ |  |  |  |
| P1 | errors.CHAT_NOT_FOUND | Error banners and messages · error · max 240 | This chat no longer exists. | ບໍ່ພົບແຊັດນີ້ແລ້ວ |  |  |  |
| P1 | errors.HOST_NOT_ALLOWED | Error banners and messages · error · max 240 | {{host}} is not a local address. Use localhost or 127.0.0.1, or add the host to HOST_ALLOWLIST in .env. | {{host}} ບໍ່ແມ່ນທີ່ຢູ່ໃນເຄື່ອງນີ້ ໃຊ້ localhost ຫຼື 127.0.0.1 ຫຼື ເພີ່ມໂຮສໃນ HOST_ALLOWLIST ໃນໄຟລ໌ .env |  |  |  |
| P1 | errors.IMPORT_INVALID | Error banners and messages · error · max 240 | This file is not a chat export this app can read. Use a JSON file exported from this app or from the old logger. | ໄຟລ໌ນີ້ບໍ່ແມ່ນໄຟລ໌ສົ່ງອອກແຊັດທີ່ແອັບອ່ານໄດ້ ໃຊ້ໄຟລ໌ JSON ທີ່ສົ່ງອອກຈາກແອັບນີ້ ຫຼື ຈາກໂປຣແກຣມບັນທຶກເດີມ |  |  |  |
| P1 | errors.INVALID_BASE_URL | Error banners and messages · error · max 240 | "{{url}}" is not a valid address. Use a form like http://localhost:11434. | "{{url}}" ບໍ່ແມ່ນທີ່ຢູ່ທີ່ຖືກຕ້ອງ ໃຊ້ຮູບແບບເຊັ່ນ http://localhost:11434 |  |  |  |
| P1 | errors.MESSAGE_NOT_FOUND | Error banners and messages · error · max 240 | This message no longer exists. | ບໍ່ພົບຂໍ້ຄວາມນີ້ແລ້ວ |  |  |  |
| P1 | errors.MIC_DENIED | Error banners and messages · error · max 240 | The microphone is blocked. Allow microphone access for this app, then press Speak again. | ໄມໂຄຣໂຟນຖືກບລັອກ ອະນຸຍາດໃຫ້ແອັບນີ້ໃຊ້ໄມໂຄຣໂຟນ ແລ້ວກົດເວົ້າອີກຄັ້ງ |  |  |  |
| P1 | errors.MIC_FAILED | Error banners and messages · error · max 240 | The microphone could not be started. Check that no other app is using it. | ເປີດໄມໂຄຣໂຟນບໍ່ໄດ້ ກວດສອບວ່າບໍ່ມີໂປຣແກຣມອື່ນໃຊ້ຢູ່ |  |  |  |
| P1 | errors.MIC_NOT_FOUND | Error banners and messages · error · max 240 | No microphone was found. Connect one, then press Speak again. | ບໍ່ພົບໄມໂຄຣໂຟນ ສຽບໄມໂຄຣໂຟນ ແລ້ວກົດເວົ້າອີກຄັ້ງ |  |  |  |
| P1 | errors.MODEL_NOT_FOUND | Error banners and messages · error · max 240 | Model {{model}} is not installed in {{provider}}. Choose another model or download it. | ຍັງບໍ່ໄດ້ຕິດຕັ້ງໂມເດວ {{model}} ໃນ {{provider}} ເລືອກໂມເດວອື່ນ ຫຼື ດາວໂຫຼດກ່ອນ |  |  |  |
| P1 | errors.NETWORK | Error banners and messages · error · max 240 | Cannot reach the app server. Check that it is running, then try again. | ເຊື່ອມຕໍ່ເຊີບເວີຂອງແອັບບໍ່ໄດ້ ກວດສອບວ່າເປີດຢູ່ ແລ້ວລອງໃໝ່ |  |  |  |
| P1 | errors.NO_MODEL_SELECTED | Error banners and messages · error · max 240 | Choose a model in the panel on the right before sending. | ເລືອກໂມເດວໃນແຜງດ້ານຂວາກ່ອນສົ່ງຂໍ້ຄວາມ |  |  |  |
| P1 | errors.NOTHING_SELECTED | Error banners and messages · error · max 240 | Select at least one message to share. | ເລືອກຢ່າງໜ້ອຍໜຶ່ງຂໍ້ຄວາມເພື່ອແບ່ງປັນ |  |  |  |
| P1 | errors.PROVIDER_HTTP_ERROR | Error banners and messages · error · max 240 | {{provider}} returned an error. Try again, or check the {{provider}} app. | {{provider}} ແຈ້ງຂໍ້ຜິດພາດ ລອງໃໝ່ ຫຼື ກວດສອບໃນໂປຣແກຣມ {{provider}} |  |  |  |
| P1 | errors.PROVIDER_UNREACHABLE | Error banners and messages · error · max 240 | Cannot reach {{provider}} at {{url}}. Check that {{provider}} is running, then try again. | ເຊື່ອມຕໍ່ {{provider}} ທີ່ {{url}} ບໍ່ໄດ້ ກວດສອບວ່າ {{provider}} ເປີດຢູ່ ແລ້ວລອງໃໝ່ |  |  |  |
| P1 | errors.QUESTION_REQUIRED | Error banners and messages · error · max 240 | Enter the question. | ກະລຸນາໃສ່ຄຳຖາມ. |  |  |  |
| P1 | errors.STREAM_FAILED | Error banners and messages · error · max 240 | The reply could not be read. Try again. | ອ່ານຄຳຕອບບໍ່ໄດ້ ລອງໃໝ່ |  |  |  |
| P1 | errors.TRANSCRIBE_FAILED | Error banners and messages · error · max 240 | Speech could not be turned into text. Try again, or choose a smaller speech recognition size in Settings. | ແປງສຽງເປັນຂໍ້ຄວາມບໍ່ໄດ້ ລອງໃໝ່ ຫຼື ເລືອກຂະໜາດໂມເດວຖອດສຽງທີ່ນ້ອຍລົງໃນການຕັ້ງຄ່າ |  |  |  |
| P1 | errors.TTS_FAILED | Error banners and messages · error · max 240 | The reply could not be read aloud. Try again. | ອ່ານຄຳຕອບອອກສຽງບໍ່ໄດ້ ລອງໃໝ່ |  |  |  |
| P1 | errors.TTS_NO_VOICE | Error banners and messages · error · max 240 | No {{language}} voice is installed in Windows. Add one in Settings > Time & language > Speech. | Windows ຍັງບໍ່ມີສຽງ{{language}} ເພີ່ມໄດ້ທີ່ ການຕັ້ງຄ່າ > ເວລາ ແລະ ພາສາ > ຄຳເວົ້າ |  |  |  |
| P1 | errors.UNKNOWN | Error banners and messages · error · max 240 | Something went wrong (code {{code}}). Try again. | ເກີດຂໍ້ຜິດພາດ (ລະຫັດ {{code}}) ລອງໃໝ່ |  |  |  |
| P1 | errors.VOICE_EXTRA_MISSING | Error banners and messages · error · max 240 | Speech features are not installed. Run this in llm-backend, then restart the app: | ຍັງບໍ່ໄດ້ຕິດຕັ້ງສ່ວນສຽງ ແລ່ນຄຳສັ່ງນີ້ໃນ llm-backend ແລ້ວເປີດແອັບໃໝ່: |  |  |  |
| P1 | errors.VOICE_MODEL_MISSING | Error banners and messages · error · max 240 | The speech model is not downloaded yet. | ຍັງບໍ່ໄດ້ດາວໂຫຼດໂມເດວສຽງ |  |  |  |
| P1 | message.chooseModel | Chat page, message and its buttons · button · max 20 | Choose model | ເລືອກໂມເດວ |  |  |  |
| P1 | message.copyMarkdown | Chat page, message and its buttons · button · max 26 | Copy as Markdown | ສຳເນົາເປັນ Markdown |  |  |  |
| P1 | message.editAndResend | Chat page, message and its buttons · button · max 24 | Edit and resend | ແກ້ໄຂແລ້ວສົ່ງໃໝ່ |  |  |  |
| P1 | message.editLabel | Chat page, message and its buttons · aria · max 80 | Edit message | ແກ້ໄຂຂໍ້ຄວາມ |  |  |  |
| P1 | message.interrupted | Chat page, message and its buttons · message · max 240 | This reply was interrupted when the app closed, so the text is incomplete. | ຄຳຕອບນີ້ຖືກຕັດ ເພາະແອັບປິດໄປລະຫວ່າງຕອບ ຂໍ້ຄວາມຈຶ່ງບໍ່ຄົບ |  |  |  |
| P1 | message.nextVersion | Chat page, message and its buttons · button · max 20 | Next version | ເວີຊັນຖັດໄປ |  |  |  |
| P1 | message.prevVersion | Chat page, message and its buttons · button · max 26 | Previous version | ເວີຊັນກ່ອນໜ້າ |  |  |  |
| P1 | message.saveAndSend | Chat page, message and its buttons · button · max 21 | Save and send | ບັນທຶກແລ້ວສົ່ງ |  |  |  |
| P1 | message.seconds | Chat page, message and its buttons · button · max 20 | {{value}} s | {{value}} ວິນາທີ |  |  |  |
| P1 | message.stop | Chat page, message and its buttons · button · max 20 | Stop | ຢຸດ |  |  |  |
| P1 | message.stopped | Chat page, message and its buttons · button · max 20 | Stopped | ຢຸດແລ້ວ |  |  |  |
| P1 | message.streaming | Chat page, message and its buttons · button · max 20 | Streaming | ກຳລັງຕອບ |  |  |  |
| P1 | message.thinking | Chat page, message and its buttons · button · max 20 | Thinking… | ກຳລັງຄິດ… |  |  |  |
| P1 | message.tokensPerSec | Chat page, message and its buttons · button · max 24 | {{value}} tok/s | {{value}} tok/s |  |  |  |
| P1 | message.versionOf | Chat page, message and its buttons · button · max 31 | {{index}}/{{count}} | {{index}}/{{count}} |  |  |  |
| P1 | message.versions | Chat page, message and its buttons · button · max 20 | Versions | ເວີຊັນ |  |  |  |
| P1 | nav.chat | Left icon rail · button · max 20 | Chat | ແຊັດ |  |  |  |
| P1 | nav.main | Left icon rail · button · max 24 | Main navigation | ເມນູຫຼັກ |  |  |  |
| P1 | nav.review | Left icon rail · button · max 23 | Review answers | ກວດຄຳຕອບ |  |  |  |
| P1 | nav.settings | Left icon rail · button · max 20 | Settings | ການຕັ້ງຄ່າ |  |  |  |
| P1 | providers.lmstudio | Provider names · button · max 20 | LM Studio | LM Studio |  |  |  |
| P1 | providers.ollama | Provider names · button · max 20 | Ollama | Ollama |  |  |  |
| P1 | review.bad | Review answers page / rating and correction under a chat answer · button · max 20 | Bad answer | ຄຳຕອບບໍ່ດີ |  |  |  |
| P1 | review.correct | Review answers page / rating and correction under a chat answer · button · max 29 | Correct the answer | ແກ້ຄຳຕອບ |  |  |  |
| P1 | review.correctAnswer | Review answers page / rating and correction under a chat answer · button · max 23 | Correct answer | ຄຳຕອບທີ່ຖືກຕ້ອງ |  |  |  |
| P1 | review.corrected | Review answers page / rating and correction under a chat answer · button · max 20 | Corrected | ແກ້ແລ້ວ |  |  |  |
| P1 | review.editCorrection | Review answers page / rating and correction under a chat answer · button · max 24 | Edit correction | ແກ້ໄຂຄຳຕອບທີ່ແກ້ |  |  |  |
| P1 | review.editorHint | Review answers page / rating and correction under a chat answer · tooltip · max 168 | When a similar question is asked in a chat that uses corrected answers, the model sees this answer first. | ເມື່ອມີຄຳຖາມຄ້າຍກັນໃນແຊັດທີ່ເປີດໃຊ້ຄຳຕອບທີ່ແກ້ແລ້ວ, ໂມເດວຈະເຫັນຄຳຕອບນີ້ກ່ອນຕອບ. |  |  |  |
| P1 | review.good | Review answers page / rating and correction under a chat answer · button · max 20 | Good answer | ຄຳຕອບດີ |  |  |  |
| P1 | review.kind | Review answers page / rating and correction under a chat answer · button · max 20 | Problem | ບັນຫາ |  |  |  |
| P1 | review.kinds.other | Review answers page / rating and correction under a chat answer · button · max 20 | Other | ອື່ນໆ |  |  |  |
| P1 | review.kinds.wrong_answer | Review answers page / rating and correction under a chat answer · button · max 20 | Wrong answer | ຕອບຜິດ |  |  |  |
| P1 | review.kinds.wrong_translation | Review answers page / rating and correction under a chat answer · button · max 28 | Wrong translation | ແປຜິດ |  |  |  |
| P1 | review.note | Review answers page / rating and correction under a chat answer · button · max 24 | Note (optional) | ໝາຍເຫດ (ບໍ່ບັງຄັບ) |  |  |  |
| P1 | review.notePlaceholder | Review answers page / rating and correction under a chat answer · placeholder · max 80 | Why it was wrong | ຜິດຍ້ອນຫຍັງ |  |  |  |
| P1 | review.rating | Review answers page / rating and correction under a chat answer · button · max 26 | Rate this answer | ໃຫ້ຄະແນນຄຳຕອບນີ້ |  |  |  |
| P1 | review.saveCorrection | Review answers page / rating and correction under a chat answer · button · max 24 | Save correction | ບັນທຶກຄຳຕອບທີ່ແກ້ |  |  |  |
| P1 | review.used | Review answers page / rating and correction under a chat answer · label · max 42 | Used {{count}} corrections | ໃຊ້ຄຳຕອບທີ່ແກ້ແລ້ວ {{count}} ຂໍ້ |  |  |  |
| P1 | review.usedHint | Review answers page / rating and correction under a chat answer · tooltip · max 125 | Corrected answers to similar questions were given to the model for this reply. | ສົ່ງຄຳຕອບທີ່ແກ້ແລ້ວຂອງຄຳຖາມທີ່ຄ້າຍກັນໃຫ້ໂມເດວເບິ່ງກ່ອນຕອບຂໍ້ນີ້. |  |  |  |
| P1 | review.useInChat | Review answers page / rating and correction under a chat answer · button · max 34 | Use corrected answers | ໃຊ້ຄຳຕອບທີ່ແກ້ແລ້ວ |  |  |  |
| P1 | review.useInChatHint | Review answers page / rating and correction under a chat answer · tooltip · max 120 | Shows the model your corrections to similar questions. | ໃຫ້ໂມເດວເຫັນຄຳຕອບທີ່ທ່ານແກ້ໄວ້ສຳລັບຄຳຖາມທີ່ຄ້າຍກັນ. |  |  |  |
| P1 | status.autosaveDb | Status bar (bottom) · label · max 45 | Auto-save on (database only) | ບັນທຶກອັດຕະໂນມັດ (ຖານຂໍ້ມູນເທົ່ານັ້ນ) |  |  |  |
| P1 | status.autosaveFiles | Status bar (bottom) · label · max 53 | Auto-save on (database and files) | ບັນທຶກອັດຕະໂນມັດ (ຖານຂໍ້ມູນ ແລະ ໄຟລ໌) |  |  |  |
| P1 | status.backendDown | Status bar (bottom) · label · max 40 | App server not reachable | ເຊື່ອມຕໍ່ເຊີບເວີຂອງແອັບບໍ່ໄດ້ |  |  |  |
| P1 | status.backendOk | Status bar (bottom) · button · max 29 | App server running | ເຊີບເວີຂອງແອັບກຳລັງເຮັດວຽກ |  |  |  |
| P1 | status.checking | Status bar (bottom) · button · max 20 | Checking… | ກຳລັງກວດສອບ… |  |  |  |
| P1 | status.label | Status bar (bottom) · aria · max 80 | Status | ສະຖານະ |  |  |  |
| P1 | status.loaded | Status bar (bottom) · button · max 28 | Loaded: {{model}} | ໂຫຼດຢູ່: {{model}} |  |  |  |
| P1 | status.loadedNone | Status bar (bottom) · button · max 20 | Loaded: none | ໂຫຼດຢູ່: ບໍ່ມີ |  |  |  |
| P1 | status.loadedUnsupported | Status bar (bottom) · label · max 82 | {{provider}} does not report which model is loaded. | {{provider}} ບໍ່ແຈ້ງວ່າໂຫຼດໂມເດວໃດຢູ່ |  |  |  |
| P1 | status.ram | Status bar (bottom) · button · max 20 | RAM | RAM |  |  |  |
| P1 | status.usedOf | Status bar (bottom) · label · max 40 | {{used}} / {{total}} GB | {{used}} / {{total}} GB |  |  |  |
| P1 | status.voice | Status bar (bottom) · button · max 28 | Voice: {{device}} | ສຽງ: {{device}} |  |  |  |
| P1 | status.vram | Status bar (bottom) · button · max 20 | VRAM | VRAM |  |  |  |
| P1 | voice.autoSend | Chat page voice controls / Settings > Voice · button · max 31 | Send after speaking | ສົ່ງທັນທີຫຼັງເວົ້າ |  |  |  |
| P1 | voice.clickToStart | Chat page voice controls / Settings > Voice · label · max 53 | Click anywhere to start listening | ຄລິກບ່ອນໃດກໍໄດ້ເພື່ອເລີ່ມຟັງ |  |  |  |
| P1 | voice.escHint | Chat page voice controls / Settings > Voice · tooltip · max 120 | Esc stops speech | Esc ຢຸດສຽງອ່ານ |  |  |  |
| P1 | voice.hearing | Chat page voice controls / Settings > Voice · button · max 20 | Hearing you… | ກຳລັງໄດ້ຍິນ… |  |  |  |
| P1 | voice.langs.auto | Chat page voice controls / Settings > Voice · option · max 40 | Auto | ອັດຕະໂນມັດ |  |  |  |
| P1 | voice.langs.en | Chat page voice controls / Settings > Voice · option · max 40 | English | English |  |  |  |
| P1 | voice.langs.lo | Chat page voice controls / Settings > Voice · option · max 40 | ລາວ (Lao) | ລາວ |  |  |  |
| P1 | voice.langs.th | Chat page voice controls / Settings > Voice · option · max 40 | ไทย (Thai) | ไทย (ໄທ) |  |  |  |
| P1 | voice.language | Chat page voice controls / Settings > Voice · button · max 23 | Voice language | ພາສາທີ່ເວົ້າ |  |  |  |
| P1 | voice.listening | Chat page voice controls / Settings > Voice · button · max 20 | Listening… | ກຳລັງຟັງ… |  |  |  |
| P1 | voice.micLevel | Chat page voice controls / Settings > Voice · button · max 26 | Microphone level | ລະດັບສຽງໄມໂຄຣໂຟນ |  |  |  |
| P1 | voice.micLevelHint | Chat page voice controls / Settings > Voice · tooltip · max 184 | Speech counts once the bar passes the mark. If it never does, raise the microphone level in Windows sound settings. | ຈະນັບວ່າເປັນສຽງເວົ້າເມື່ອແຖບເລີຍຂີດ ຖ້າບໍ່ເຄີຍເລີຍຂີດ ໃຫ້ເພີ່ມລະດັບໄມໂຄຣໂຟນໃນການຕັ້ງຄ່າສຽງຂອງ Windows |  |  |  |
| P1 | voice.micMode | Chat page voice controls / Settings > Voice · button · max 20 | Mic | ໄມ |  |  |  |
| P1 | voice.modes.always | Chat page voice controls / Settings > Voice · option · max 50 | Conversation (always listening) | ສົນທະນາຕໍ່ເນື່ອງ (ເປີດໄມຄ້າງໄວ້) |  |  |  |
| P1 | voice.modes.press | Chat page voice controls / Settings > Voice · option · max 58 | Press to speak (click again to send) | ກົດແລ້ວເວົ້າ (ກົດອີກຄັ້ງເພື່ອສົ່ງ) |  |  |  |
| P1 | voice.pausedReply | Chat page voice controls / Settings > Voice · button · max 36 | Waiting for the reply… | ລໍຖ້າຄຳຕອບ… |  |  |  |
| P1 | voice.pausedSpeaking | Chat page voice controls / Settings > Voice · label · max 45 | Reading aloud… (Esc to skip) | ກຳລັງອ່ານ… (Esc ເພື່ອຂ້າມ) |  |  |  |
| P1 | voice.readAloud | Chat page voice controls / Settings > Voice · button · max 29 | Read replies aloud | ອ່ານຄຳຕອບອອກສຽງ |  |  |  |
| P1 | voice.readAloudOne | Chat page voice controls / Settings > Voice · button · max 20 | Read aloud | ອ່ານອອກສຽງ |  |  |  |
| P1 | voice.sendNow | Chat page voice controls / Settings > Voice · label · max 71 | Click to send what you said now (Ctrl+Space) | ຄລິກເພື່ອສົ່ງສິ່ງທີ່ເວົ້າທັນທີ (Ctrl+Space) |  |  |  |
| P1 | voice.sensitivities.high | Chat page voice controls / Settings > Voice · option · max 47 | High (quiet room, soft voice) | ສູງ (ຫ້ອງງຽບ ເວົ້າຄ່ອຍ) |  |  |  |
| P1 | voice.sensitivities.low | Chat page voice controls / Settings > Voice · option · max 40 | Low (noisy room) | ຕ່ຳ (ຫ້ອງມີສຽງລົບກວນ) |  |  |  |
| P1 | voice.sensitivities.medium | Chat page voice controls / Settings > Voice · option · max 40 | Medium | ກາງ |  |  |  |
| P1 | voice.sensitivity | Chat page voice controls / Settings > Voice · button · max 20 | Sensitivity | ຄວາມໄວໄມ |  |  |  |
| P1 | voice.speak | Chat page voice controls / Settings > Voice · button · max 20 | Speak | ເວົ້າ |  |  |  |
| P1 | voice.startListening | Chat page voice controls / Settings > Voice · button · max 24 | Start listening | ເລີ່ມຟັງ |  |  |  |
| P1 | voice.stopListening | Chat page voice controls / Settings > Voice · label · max 58 | Click to stop listening (Ctrl+Space) | ຄລິກເພື່ອຢຸດຟັງ (Ctrl+Space) |  |  |  |
| P1 | voice.stopRecording | Chat page voice controls / Settings > Voice · button · max 23 | Stop recording | ຢຸດອັດ |  |  |  |
| P1 | voice.transcribing | Chat page voice controls / Settings > Voice · button · max 21 | Transcribing… | ກຳລັງຖອດສຽງ… |  |  |  |
| P2 | chatMenu.delete | Chat list, … menu of a chat · button · max 20 | Delete | ລຶບ |  |  |  |
| P2 | chatMenu.exportJson | Chat list, … menu of a chat · button · max 23 | Export as JSON | ສົ່ງອອກເປັນ JSON |  |  |  |
| P2 | chatMenu.exportMd | Chat list, … menu of a chat · button · max 29 | Export as Markdown | ສົ່ງອອກເປັນ Markdown |  |  |  |
| P2 | chatMenu.label | Chat list, … menu of a chat · aria · max 80 | Actions for {{title}} | ການເຮັດວຽກສຳລັບ {{title}} |  |  |  |
| P2 | chatMenu.pin | Chat list, … menu of a chat · button · max 20 | Pin | ປັກໝຸດ |  |  |  |
| P2 | chatMenu.rename | Chat list, … menu of a chat · button · max 20 | Rename | ປ່ຽນຊື່ |  |  |  |
| P2 | chatMenu.share | Chat list, … menu of a chat · button · max 20 | Share | ແບ່ງປັນ |  |  |  |
| P2 | chatMenu.tags | Chat list, … menu of a chat · button · max 20 | Edit tags | ແກ້ໄຂແທັກ |  |  |  |
| P2 | chatMenu.unpin | Chat list, … menu of a chat · button · max 20 | Unpin | ເຊົາປັກໝຸດ |  |  |  |
| P2 | dialogs.deleteBody | Dialogs: rename, tags, delete · message · max 240 | "{{title}}" and all its messages will be deleted from this computer. This cannot be undone. | "{{title}}" ແລະ ຂໍ້ຄວາມທັງໝົດຈະຖືກລຶບອອກຈາກເຄື່ອງນີ້ ແລະ ກູ້ຄືນບໍ່ໄດ້ |  |  |  |
| P2 | dialogs.deleteConfirm | Dialogs: rename, tags, delete · button · max 20 | Delete | ລຶບ |  |  |  |
| P2 | dialogs.deleteTitle | Dialogs: rename, tags, delete · heading · max 40 | Delete this chat? | ລຶບແຊັດນີ້ບໍ? |  |  |  |
| P2 | dialogs.renameLabel | Dialogs: rename, tags, delete · aria · max 80 | Chat name | ຊື່ແຊັດ |  |  |  |
| P2 | dialogs.renameTitle | Dialogs: rename, tags, delete · heading · max 40 | Rename chat | ປ່ຽນຊື່ແຊັດ |  |  |  |
| P2 | dialogs.tagRemove | Dialogs: rename, tags, delete · button · max 29 | Remove tag {{tag}} | ລຶບແທັກ {{tag}} |  |  |  |
| P2 | dialogs.tagsCurrent | Dialogs: rename, tags, delete · button · max 28 | Tags on this chat | ແທັກຂອງແຊັດນີ້ |  |  |  |
| P2 | dialogs.tagsHint | Dialogs: rename, tags, delete · tooltip · max 120 | Press Enter to add a tag. | ກົດ Enter ເພື່ອເພີ່ມແທັກ |  |  |  |
| P2 | dialogs.tagsNone | Dialogs: rename, tags, delete · button · max 20 | No tags yet. | ຍັງບໍ່ມີແທັກ |  |  |  |
| P2 | dialogs.tagsPlaceholder | Dialogs: rename, tags, delete · placeholder · max 80 | Add a tag | ເພີ່ມແທັກ |  |  |  |
| P2 | dialogs.tagsTitle | Dialogs: rename, tags, delete · heading · max 40 | Edit tags | ແກ້ໄຂແທັກ |  |  |  |
| P2 | io.exportAll | Chat list, Import and Export · button · max 26 | All chats (JSON) | ທຸກແຊັດ (JSON) |  |  |  |
| P2 | io.exportThisJson | Chat list, Import and Export · button · max 26 | This chat (JSON) | ແຊັດນີ້ (JSON) |  |  |  |
| P2 | io.exportThisMd | Chat list, Import and Export · button · max 32 | This chat (Markdown) | ແຊັດນີ້ (Markdown) |  |  |  |
| P2 | io.imported | Chat list, Import and Export · label · max 95 | Imported {{count}} chats, skipped {{skipped}} already here. | ນຳເຂົ້າ {{count}} ແຊັດ ຂ້າມ {{skipped}} ແຊັດທີ່ມີຢູ່ແລ້ວ |  |  |  |
| P2 | io.importLabel | Chat list, Import and Export · aria · max 80 | Import chats from a JSON file | ນຳເຂົ້າແຊັດຈາກໄຟລ໌ JSON |  |  |  |
| P2 | panel.contextLength | Chat settings panel (right column) · button · max 23 | Context length | ຄວາມຍາວ context |  |  |  |
| P2 | panel.contextLimitUnknown | Chat settings panel (right column) · label · max 106 | Limit not known. Set a context length to see how full the chat is. | ບໍ່ຮູ້ຂີດຈຳກັດ ຕັ້ງຄວາມຍາວ context ເພື່ອເບິ່ງວ່າແຊັດໃກ້ເຕັມປານໃດ |  |  |  |
| P2 | panel.contextNear | Chat settings panel (right column) · label · max 98 | Nearing the limit. Start a new chat to keep answers accurate. | ໃກ້ຮອດຂີດຈຳກັດແລ້ວ ເລີ່ມແຊັດໃໝ່ເພື່ອໃຫ້ຄຳຕອບຍັງຖືກຕ້ອງ |  |  |  |
| P2 | panel.contextOver | Chat settings panel (right column) · label · max 103 | Over the limit. The model no longer sees the start of this chat. | ເກີນຂີດຈຳກັດແລ້ວ ໂມເດວບໍ່ເຫັນຊ່ວງຕົ້ນຂອງແຊັດນີ້ |  |  |  |
| P2 | panel.contextSetOnLoad | Chat settings panel (right column) · message · max 240 | {{provider}} sets this when the model is loaded. Change it in {{provider}}. | {{provider}} ກຳນົດຄ່ານີ້ຕອນໂຫຼດໂມເດວ ໃຫ້ປ່ຽນໃນ {{provider}} |  |  |  |
| P2 | panel.contextUsed | Chat settings panel (right column) · button · max 20 | Context used | context ທີ່ໃຊ້ໄປ |  |  |  |
| P2 | panel.default | Chat settings panel (right column) · button · max 20 | Default | ຄ່າເລີ່ມຕົ້ນ |  |  |  |
| P2 | panel.empty | Chat settings panel (right column) · label · max 72 | Create or open a chat to change its settings. | ສ້າງ ຫຼື ເປີດແຊັດເພື່ອປັບການຕັ້ງຄ່າ |  |  |  |
| P2 | panel.label | Chat settings panel (right column) · aria · max 80 | Chat settings | ການຕັ້ງຄ່າແຊັດ |  |  |  |
| P2 | panel.maxTokens | Chat settings panel (right column) · button · max 20 | Max tokens | Max tokens |  |  |  |
| P2 | panel.model | Chat settings panel (right column) · button · max 20 | Model | ໂມເດວ |  |  |  |
| P2 | panel.noModels | Chat settings panel (right column) · label · max 100 | No models found in {{provider}}. Download a model there first. | ບໍ່ພົບໂມເດວໃນ {{provider}} ໃຫ້ດາວໂຫຼດໂມເດວໃນໂປຣແກຣມນັ້ນກ່ອນ |  |  |  |
| P2 | panel.provider | Chat settings panel (right column) · button · max 20 | Provider | ຜູ້ໃຫ້ບໍລິການ |  |  |  |
| P2 | panel.refreshModels | Chat settings panel (right column) · button · max 29 | Refresh model list | ໂຫຼດລາຍການໂມເດວໃໝ່ |  |  |  |
| P2 | panel.selectModel | Chat settings panel (right column) · button · max 23 | Choose a model | ເລືອກໂມເດວ |  |  |  |
| P2 | panel.systemHint | Chat settings panel (right column) · tooltip · max 120 | Used for new messages in this chat; new chats start with it. | ໃຊ້ກັບຂໍ້ຄວາມໃໝ່ໃນແຊັດນີ້ ແລະ ແຊັດໃໝ່ຈະເລີ່ມດ້ວຍຂໍ້ຄວາມນີ້ |  |  |  |
| P2 | panel.systemPrompt | Chat settings panel (right column) · button · max 21 | System prompt | System prompt |  |  |  |
| P2 | panel.temperature | Chat settings panel (right column) · button · max 20 | Temperature | Temperature |  |  |  |
| P2 | panel.title | Chat settings panel (right column) · heading · max 40 | This chat | ແຊັດນີ້ |  |  |  |
| P2 | panel.unsaved | Chat settings panel (right column) · label · max 69 | Not saved yet (Ctrl+Enter or click outside) | ຍັງບໍ່ໄດ້ບັນທຶກ (Ctrl+Enter ຫຼື ຄລິກນອກຊ່ອງ) |  |  |  |
| P2 | panel.useDefault | Chat settings panel (right column) · button · max 20 | Use default | ໃຊ້ຄ່າເລີ່ມຕົ້ນ |  |  |  |
| P2 | review.add | Review answers page / rating and correction under a chat answer · button · max 23 | Add correction | ເພີ່ມຄຳຕອບທີ່ແກ້ |  |  |  |
| P2 | review.addTitle | Review answers page / rating and correction under a chat answer · heading · max 40 | New correction | ຄຳຕອບທີ່ແກ້ໃໝ່ |  |  |  |
| P2 | review.allKinds | Review answers page / rating and correction under a chat answer · button · max 20 | All problems | ທຸກບັນຫາ |  |  |  |
| P2 | review.chatDeleted | Review answers page / rating and correction under a chat answer · button · max 20 | Chat deleted | ແຊັດຖືກລຶບແລ້ວ |  |  |  |
| P2 | review.confirmDelete | Review answers page / rating and correction under a chat answer · button · max 24 | Delete for good | ຢືນຢັນລຶບ |  |  |  |
| P2 | review.correctionsEmpty | Review answers page / rating and correction under a chat answer · label · max 40 | No corrected answers yet. | ຍັງບໍ່ມີຄຳຕອບທີ່ແກ້ແລ້ວ. |  |  |  |
| P2 | review.delete | Review answers page / rating and correction under a chat answer · button · max 20 | Delete | ລຶບ |  |  |  |
| P2 | review.edit | Review answers page / rating and correction under a chat answer · button · max 20 | Edit | ແກ້ໄຂ |  |  |  |
| P2 | review.enabled | Review answers page / rating and correction under a chat answer · button · max 28 | Use when chatting | ໃຊ້ຕອນແຊັດ |  |  |  |
| P2 | review.export.body | Review answers page / rating and correction under a chat answer · message · max 240 | One conversation per line in chat-message format, for fine-tuning tools such as Unsloth. The file is saved on this PC only. | ໜຶ່ງແຖວຕໍ່ໜຶ່ງບົດສົນທະນາໃນຮູບແບບ chat-message ສຳລັບເຄື່ອງມື fine-tune ເຊັ່ນ Unsloth. ໄຟລ໌ຈະບັນທຶກໄວ້ໃນເຄື່ອງນີ້ເທົ່ານັ້ນ. |  |  |  |
| P2 | review.export.button | Review answers page / rating and correction under a chat answer · button · max 20 | Export JSONL | ສົ່ງອອກ JSONL |  |  |  |
| P2 | review.export.corrections | Review answers page / rating and correction under a chat answer · label · max 79 | Corrected answers (only those used when chatting) | ຄຳຕອບທີ່ແກ້ແລ້ວ (ສະເພາະທີ່ເປີດໃຊ້) |  |  |  |
| P2 | review.export.done | Review answers page / rating and correction under a chat answer · label · max 45 | Exported {{count}} examples. | ສົ່ງອອກ {{count}} ຕົວຢ່າງແລ້ວ |  |  |  |
| P2 | review.export.from | Review answers page / rating and correction under a chat answer · button · max 20 | From | ຕັ້ງແຕ່ |  |  |  |
| P2 | review.export.include | Review answers page / rating and correction under a chat answer · button · max 20 | Include | ລວມ |  |  |  |
| P2 | review.export.includeSystem | Review answers page / rating and correction under a chat answer · label · max 52 | Include the chat's system prompt | ລວມ System prompt ຂອງແຊັດ |  |  |  |
| P2 | review.export.nothing | Review answers page / rating and correction under a chat answer · label · max 48 | Nothing matches these options. | ບໍ່ມີຂໍ້ມູນທີ່ກົງກັບຕົວເລືອກນີ້. |  |  |  |
| P2 | review.export.redact | Review answers page / rating and correction under a chat answer · label · max 103 | Hide emails, phone numbers and 13-digit ID numbers (best effort) | ເຊື່ອງອີເມວ, ເບີໂທ ແລະ ເລກບັດປະຈຳຕົວ 13 ຫຼັກ (ເທົ່າທີ່ເຮັດໄດ້) |  |  |  |
| P2 | review.export.thumbsUp | Review answers page / rating and correction under a chat answer · label · max 80 | Answers rated 👍, with the conversation before them | ຄຳຕອບທີ່ໄດ້ 👍 ພ້ອມບົດສົນທະນາກ່ອນໜ້າ |  |  |  |
| P2 | review.export.title | Review answers page / rating and correction under a chat answer · heading · max 45 | Export training data (JSONL) | ສົ່ງອອກຂໍ້ມູນ train (JSONL) |  |  |  |
| P2 | review.export.to | Review answers page / rating and correction under a chat answer · button · max 20 | To | ເຖິງ |  |  |  |
| P2 | review.export.warning | Review answers page / rating and correction under a chat answer · message · max 240 | Hiding is not guaranteed: unusual formats can be missed. Check the file before you use or share it. | ການເຊື່ອງບໍ່ຮັບປະກັນ, ຮູບແບບທີ່ແປກອາດຫຼຸດໄດ້. ກວດໄຟລ໌ກ່ອນນຳໄປໃຊ້ ຫຼື ສົ່ງຕໍ່. |  |  |  |
| P2 | review.intro | Review answers page / rating and correction under a chat answer · message · max 412 | Local models do not learn from chats on their own. Rate answers and write the right answer for wrong ones: the app shows those corrections to the model when a similar question comes up. You can also export them to train (fine-tune) a model outside this app. | ໂມເດວໃນເຄື່ອງບໍ່ໄດ້ຮຽນຮູ້ຈາກການແຊັດເອງ. ໃຫ້ຄະແນນຄຳຕອບ ແລະ ຂຽນຄຳຕອບທີ່ຖືກສຳລັບຄຳຕອບທີ່ຜິດ, ແລ້ວແອັບຈະສົ່ງຄຳຕອບທີ່ແກ້ແລ້ວໃຫ້ໂມເດວເບິ່ງເມື່ອມີຄຳຖາມຄ້າຍກັນ. ທ່ານຍັງສາມາດສົ່ງອອກຂໍ້ມູນນີ້ໄປ train (fine-tune) ໂມເດວນອກແອັບໄດ້ນຳ. |  |  |  |
| P2 | review.modelAnswer | Review answers page / rating and correction under a chat answer · button · max 23 | Model's answer | ຄຳຕອບຂອງໂມເດວ |  |  |  |
| P2 | review.notWrong | Review answers page / rating and correction under a chat answer · button · max 20 | Not wrong | ບໍ່ຜິດ |  |  |  |
| P2 | review.off | Review answers page / rating and correction under a chat answer · button · max 20 | Not used | ບໍ່ໄດ້ໃຊ້ |  |  |  |
| P2 | review.originalAnswer | Review answers page / rating and correction under a chat answer · label · max 40 | Model's original answer | ຄຳຕອບເດີມຂອງໂມເດວ |  |  |  |
| P2 | review.question | Review answers page / rating and correction under a chat answer · button · max 20 | Question | ຄຳຖາມ |  |  |  |
| P2 | review.queueEmpty | Review answers page / rating and correction under a chat answer · label · max 98 | No answers waiting. Answers you mark 👎 in a chat appear here. | ບໍ່ມີຄຳຕອບທີ່ລໍຖ້າແກ້. ຄຳຕອບທີ່ທ່ານກົດ 👎 ໃນແຊັດຈະມາສະແດງຢູ່ນີ້. |  |  |  |
| P2 | review.search | Review answers page / rating and correction under a chat answer · button · max 29 | Search corrections | ຊອກຫາຄຳຕອບທີ່ແກ້ |  |  |  |
| P2 | review.tabs.corrections | Review answers page / rating and correction under a chat answer · button · max 28 | Corrected answers | ຄຳຕອບທີ່ແກ້ແລ້ວ |  |  |  |
| P2 | review.tabs.export | Review answers page / rating and correction under a chat answer · button · max 31 | Export for training | ສົ່ງອອກເພື່ອ train |  |  |  |
| P2 | review.tabs.queue | Review answers page / rating and correction under a chat answer · button · max 36 | To correct ({{count}}) | ລໍຖ້າແກ້ ({{count}}) |  |  |  |
| P2 | review.title | Review answers page / rating and correction under a chat answer · heading · max 40 | Review answers | ກວດຄຳຕອບ |  |  |  |
| P2 | search.count | Chat list, search results · button · max 28 | {{count}} results | ພົບ {{count}} ລາຍການ |  |  |  |
| P2 | search.inTitle | Chat list, search results · heading · max 40 | Chat title | ຊື່ແຊັດ |  |  |  |
| P2 | search.results | Chat list, search results · button · max 23 | Search results | ຜົນການຄົ້ນຫາ |  |  |  |
| P2 | search.role.assistant | Chat list, search results · button · max 20 | Model | ໂມເດວ |  |  |  |
| P2 | search.role.user | Chat list, search results · button · max 20 | You | ທ່ານ |  |  |  |
| P2 | settings.data | Settings page · button · max 20 | Data | ຂໍ້ມູນ |  |  |  |
| P2 | settings.draft | Settings page · button · max 28 | Draft translation | ຄຳແປສະບັບຮ່າງ |  |  |  |
| P2 | settings.draftHint | Settings page · tooltip · max 120 | This translation was drafted with AI and has not been reviewed yet. | ຄຳແປນີ້ຮ່າງດ້ວຍ AI ແລະ ຍັງບໍ່ໄດ້ກວດທານ |  |  |  |
| P2 | settings.folder | Settings page · button · max 20 | Folder | ໂຟນເດີ |  |  |  |
| P2 | settings.interface | Settings page · button · max 20 | Interface | ການສະແດງຜົນ |  |  |  |
| P2 | settings.language | Settings page · button · max 20 | Language | ພາສາ |  |  |  |
| P2 | settings.lmstudioUrl | Settings page · button · max 28 | LM Studio address | ທີ່ຢູ່ LM Studio |  |  |  |
| P2 | settings.localOnly | Settings page · label · max 55 | Only local addresses are accepted. | ຮັບສະເພາະທີ່ຢູ່ໃນເຄື່ອງນີ້ເທົ່ານັ້ນ |  |  |  |
| P2 | settings.ollamaUrl | Settings page · button · max 23 | Ollama address | ທີ່ຢູ່ Ollama |  |  |  |
| P2 | settings.providers | Settings page · button · max 20 | Providers | ຜູ້ໃຫ້ບໍລິການ |  |  |  |
| P2 | settings.saved | Settings page · button · max 20 | Saved | ບັນທຶກແລ້ວ |  |  |  |
| P2 | settings.saveToFiles | Settings page · button · max 31 | Save chats to files | ບັນທຶກແຊັດເປັນໄຟລ໌ |  |  |  |
| P2 | settings.saveToFilesHint | Settings page · tooltip · max 120 | Keep a .json and .md copy in chat_logs/ | ເກັບສຳເນົາ .json ແລະ .md ໄວ້ໃນ chat_logs/ |  |  |  |
| P2 | settings.theme | Settings page · button · max 20 | Theme | ທີມ |  |  |  |
| P2 | settings.themes.dark | Settings page · option · max 40 | Dark | ມືດ |  |  |  |
| P2 | settings.themes.light | Settings page · option · max 40 | Light | ແຈ້ງ |  |  |  |
| P2 | settings.themes.system | Settings page · option · max 40 | Follow system | ຕາມລະບົບ |  |  |  |
| P2 | settings.title | Settings page · heading · max 40 | Settings | ການຕັ້ງຄ່າ |  |  |  |
| P2 | share.copyMarkdown | Share dialog · button · max 26 | Copy as Markdown | ສຳເນົາເປັນ Markdown |  |  |  |
| P2 | share.format | Share dialog · button · max 20 | Format | ຮູບແບບ |  |  |  |
| P2 | share.html | Share dialog · button · max 26 | Web page (.html) | ໜ້າເວັບ (.html) |  |  |  |
| P2 | share.htmlHint | Share dialog · tooltip · max 120 | Opens in any browser, works offline | ເປີດໄດ້ໃນທຸກບຣາວເຊີ ໃຊ້ງານແບບອອບໄລນ໌ໄດ້ |  |  |  |
| P2 | share.include | Share dialog · button · max 24 | What to include | ສິ່ງທີ່ຈະລວມ |  |  |  |
| P2 | share.md | Share dialog · button · max 23 | Markdown (.md) | Markdown (.md) |  |  |  |
| P2 | share.meta | Share dialog · button · max 34 | Model names and times | ຊື່ໂມເດວ ແລະ ເວລາ |  |  |  |
| P2 | share.pick | Share dialog · button · max 31 | Messages to include | ຂໍ້ຄວາມທີ່ຈະລວມ |  |  |  |
| P2 | share.pickHint | Share dialog · tooltip · max 120 | Tick the messages you want to share. | ໝາຍເລືອກຂໍ້ຄວາມທີ່ຕ້ອງການແບ່ງປັນ |  |  |  |
| P2 | share.preview | Share dialog · button · max 20 | Preview | ຕົວຢ່າງ |  |  |  |
| P2 | share.redact | Share dialog · label · max 85 | Try to hide emails, phone numbers and Thai ID numbers | ພະຍາຍາມເຊື່ອງອີເມວ ເບີໂທລະສັບ ແລະ ເລກບັດປະຈຳຕົວໄທ |  |  |  |
| P2 | share.redactWarning | Share dialog · message · max 240 | Hiding personal data is best effort and not guaranteed. Open the file and check it before you send it. | ການເຊື່ອງຂໍ້ມູນສ່ວນຕົວເຮັດໄດ້ເທົ່າທີ່ເຮັດໄດ້ ບໍ່ຮັບປະກັນວ່າຄົບ ເປີດໄຟລ໌ກວດເບິ່ງກ່ອນສົ່ງ |  |  |  |
| P2 | share.save | Share dialog · button · max 20 | Save file | ບັນທຶກໄຟລ໌ |  |  |  |
| P2 | share.selected | Share dialog · label · max 47 | Selected messages ({{count}}) | ຂໍ້ຄວາມທີ່ເລືອກ ({{count}}) |  |  |  |
| P2 | share.subtitle | Share dialog · heading · max 111 | Creates a file you can send. Nothing is uploaded and no link is made. | ສ້າງໄຟລ໌ທີ່ສົ່ງຕໍ່ໄດ້ ບໍ່ມີການອັບໂຫຼດ ແລະ ບໍ່ສ້າງລິ້ງ |  |  |  |
| P2 | share.system | Share dialog · button · max 21 | System prompt | System prompt |  |  |  |
| P2 | share.title | Share dialog · heading · max 40 | Share this chat | ແບ່ງປັນແຊັດນີ້ |  |  |  |
| P2 | share.versions | Share dialog · button · max 34 | Other answer versions | ຄຳຕອບເວີຊັນອື່ນ |  |  |  |
| P2 | share.whole | Share dialog · button · max 20 | Whole chat | ທັງແຊັດ |  |  |  |
| P2 | voice.cpu | Chat page voice controls / Settings > Voice · button · max 20 | CPU | CPU |  |  |  |
| P2 | voice.download | Chat page voice controls / Settings > Voice · button · max 28 | Download {{name}} | ດາວໂຫຼດ{{name}} |  |  |  |
| P2 | voice.downloaded | Chat page voice controls / Settings > Voice · button · max 36 | {{name}} is downloaded | ດາວໂຫຼດ{{name}}ແລ້ວ |  |  |  |
| P2 | voice.downloadHint | Chat page voice controls / Settings > Voice · tooltip · max 124 | Downloads from Hugging Face into the app's data folder. Nothing else is sent. | ດາວໂຫຼດຈາກ Hugging Face ລົງໂຟນເດີຂໍ້ມູນຂອງແອັບ ບໍ່ສົ່ງຂໍ້ມູນອື່ນອອກໄປ |  |  |  |
| P2 | voice.downloading | Chat page voice controls / Settings > Voice · label · max 74 | Downloading {{name}}: {{done}} of {{total}} GB | ກຳລັງດາວໂຫຼດ{{name}}: {{done}} ຈາກ {{total}} GB |  |  |  |
| P2 | voice.fallback.CUDA_FAILED | Chat page voice controls / Settings > Voice · message · max 240 | The GPU could not run speech recognition, so the CPU is used. See README: GPU fallback. | ກາດຈໍຖອດສຽງບໍ່ໄດ້ ຈຶ່ງໃຊ້ CPU ເບິ່ງ README ຫົວຂໍ້ GPU fallback |  |  |  |
| P2 | voice.fallback.NO_NVIDIA_GPU | Chat page voice controls / Settings > Voice · label · max 64 | No NVIDIA GPU found, so the CPU is used. | ບໍ່ພົບກາດຈໍ NVIDIA ຈຶ່ງໃຊ້ CPU |  |  |  |
| P2 | voice.fallback.VRAM_LOW | Chat page voice controls / Settings > Voice · label · max 103 | Not enough free VRAM next to the chat model, so the CPU is used. | VRAM ເຫຼືອບໍ່ພໍເມື່ອມີໂມເດວແຊັດໂຫຼດຢູ່ ຈຶ່ງໃຊ້ CPU |  |  |  |
| P2 | voice.freeSpace | Chat page voice controls / Settings > Voice · button · max 28 | {{free}} GB free. | ພື້ນທີ່ຫວ່າງ {{free}} GB |  |  |  |
| P2 | voice.gpu | Chat page voice controls / Settings > Voice · button · max 20 | GPU | GPU |  |  |  |
| P2 | voice.idle | Chat page voice controls / Settings > Voice · button · max 28 | Unload after idle | ປ່ອຍໜ່ວຍຄວາມຈຳເມື່ອບໍ່ໄດ້ໃຊ້ |  |  |  |
| P2 | voice.laoVoice | Chat page voice controls / Settings > Voice · button · max 20 | Lao voice | ສຽງພາສາລາວ |  |  |  |
| P2 | voice.minutes | Chat page voice controls / Settings > Voice · button · max 28 | {{count}} minutes | {{count}} ນາທີ |  |  |  |
| P2 | voice.never | Chat page voice controls / Settings > Voice · button · max 20 | Never | ບໍ່ປ່ອຍ |  |  |  |
| P2 | voice.notLoaded | Chat page voice controls / Settings > Voice · button · max 20 | not loaded | ຍັງບໍ່ໄດ້ໂຫຼດ |  |  |  |
| P2 | voice.runningOn | Chat page voice controls / Settings > Voice · button · max 20 | Running on | ເຮັດວຽກເທິງ |  |  |  |
| P2 | voice.shortcut | Chat page voice controls / Settings > Voice · label · max 58 | Ctrl+Space starts or stops recording | Ctrl+Space ເລີ່ມ ຫຼື ຢຸດອັດສຽງ |  |  |  |
| P2 | voice.size | Chat page voice controls / Settings > Voice · label · max 40 | Speech recognition size | ຂະໜາດໂມເດວຖອດສຽງ |  |  |  |
| P2 | voice.title | Chat page voice controls / Settings > Voice · heading · max 40 | Voice | ສຽງ |  |  |  |
| P2 | voice.ttsModel | Chat page voice controls / Settings > Voice · button · max 24 | Lao voice model | ໂມເດວສຽງພາສາລາວ |  |  |  |
| P2 | voice.vramUsed | Chat page voice controls / Settings > Voice · label · max 40 | uses about {{gb}} GB VRAM | ໃຊ້ VRAM ປະມານ {{gb}} GB |  |  |  |
| P2 | voice.whisperModel | Chat page voice controls / Settings > Voice · button · max 34 | speech model {{size}} | ໂມເດວຖອດສຽງ {{size}} |  |  |  |
| P3 | dataFolder.change | Settings > Data folder dialog · button · max 21 | Change folder | ປ່ຽນໂຟນເດີ |  |  |  |
| P3 | dataFolder.drive | Settings > Data folder dialog · button · max 20 | Drive | ໄດຣຟ໌ |  |  |  |
| P3 | dataFolder.driveOption | Settings > Data folder dialog · label · max 69 | {{drive}}  {{free}} GB free of {{total}} GB | {{drive}}  ຫວ່າງ {{free}} GB ຈາກ {{total}} GB |  |  |  |
| P3 | dataFolder.folder | Settings > Data folder dialog · button · max 20 | Folder | ໂຟນເດີ |  |  |  |
| P3 | dataFolder.fromEnv | Settings > Data folder dialog · label · max 109 | This folder is set by DATA_DIR in llm-backend\\.env. Change it there. | ໂຟນເດີນີ້ກຳນົດດ້ວຍ DATA_DIR ໃນ llm-backend\\.env ໃຫ້ປ່ຽນທີ່ນັ້ນ |  |  |  |
| P3 | dataFolder.move | Settings > Data folder dialog · label · max 42 | Move my current data there | ຍ້າຍຂໍ້ມູນປັດຈຸບັນໄປທີ່ນັ້ນນຳ |  |  |  |
| P3 | dataFolder.moveHint | Settings > Data folder dialog · tooltip · max 130 | Copied when the app starts next time. The old folder is kept until you delete it. | ຈະສຳເນົາຕອນເປີດແອັບຄັ້ງຕໍ່ໄປ ໂຟນເດີເດີມຈະຍັງຢູ່ຈົນກວ່າທ່ານຈະລຶບເອງ |  |  |  |
| P3 | dataFolder.restart | Settings > Data folder dialog · label · max 64 | Restart the app to start using {{path}}. | ເປີດແອັບໃໝ່ເພື່ອເລີ່ມໃຊ້ {{path}} |  |  |  |
| P3 | dataFolder.save | Settings > Data folder dialog · button · max 24 | Use this folder | ໃຊ້ໂຟນເດີນີ້ |  |  |  |
| P3 | dataFolder.subtitle | Settings > Data folder dialog · heading · max 108 | Chats, chat_logs, backups and voice models are kept in this folder. | ແຊັດ, chat_logs, ໄຟລ໌ສຳຮອງ ແລະ ໂມເດວສຽງ ເກັບຢູ່ໃນໂຟນເດີນີ້ |  |  |  |
| P3 | dataFolder.title | Settings > Data folder dialog · heading · max 40 | Move app data | ຍ້າຍຂໍ້ມູນຂອງແອັບ |  |  |  |
| P3 | errors.AUDIO_TOO_LARGE | Error banners and messages · error · max 240 | The recording is too long. Record a shorter message. | ສຽງທີ່ອັດຍາວເກີນໄປ ລອງອັດໃຫ້ສັ້ນລົງ |  |  |  |
| P3 | errors.CANNOT_EDIT | Error banners and messages · error · max 240 | Only your own messages can be edited. | ແກ້ໄຂໄດ້ສະເພາະຂໍ້ຄວາມຂອງທ່ານເທົ່ານັ້ນ |  |  |  |
| P3 | errors.CANNOT_REGENERATE | Error banners and messages · error · max 240 | Only replies from the model can be regenerated. | ສ້າງຄຳຕອບໃໝ່ໄດ້ສະເພາະຂໍ້ຄວາມທີ່ໂມເດວຕອບເທົ່ານັ້ນ |  |  |  |
| P3 | errors.CORRECTION_NOT_FOUND | Error banners and messages · error · max 240 | This correction no longer exists. | ບໍ່ພົບຄຳຕອບທີ່ແກ້ນີ້ແລ້ວ. |  |  |  |
| P3 | errors.DATA_DIR_FROM_ENV | Error banners and messages · error · max 240 | The data folder is set by DATA_DIR in .env, so it cannot be changed here. | ໂຟນເດີຂໍ້ມູນຖືກກຳນົດດ້ວຍ DATA_DIR ໃນໄຟລ໌ .env ຈຶ່ງປ່ຽນທີ່ນີ້ບໍ່ໄດ້ |  |  |  |
| P3 | errors.DATA_DIR_INVALID | Error banners and messages · error · max 240 | "{{path}}" is not a full folder path. Use a form like E:\\LocalLLMStudio. | "{{path}}" ບໍ່ແມ່ນທີ່ຢູ່ໂຟນເດີແບບເຕັມ ໃຊ້ຮູບແບບເຊັ່ນ E:\\LocalLLMStudio |  |  |  |
| P3 | errors.DATA_DIR_NESTED | Error banners and messages · error · max 240 | The new folder cannot be inside the current one, or the other way round. | ໂຟນເດີໃໝ່ຢູ່ໃນໂຟນເດີເດີມບໍ່ໄດ້ ແລະ ກົງກັນຂ້າມກໍບໍ່ໄດ້ |  |  |  |
| P3 | errors.DATA_DIR_NOT_WRITABLE | Error banners and messages · error · max 240 | The app cannot write to {{path}}. Choose another folder. | ແອັບຂຽນໄຟລ໌ລົງໃນ {{path}} ບໍ່ໄດ້ ໃຫ້ເລືອກໂຟນເດີອື່ນ |  |  |  |
| P3 | errors.DATA_DIR_SAME | Error banners and messages · error · max 240 | This is already the data folder. | ນີ້ແມ່ນໂຟນເດີຂໍ້ມູນທີ່ໃຊ້ຢູ່ແລ້ວ |  |  |  |
| P3 | errors.DISK_SPACE_LOW | Error banners and messages · error · max 240 | Not enough free disk space for this download. | ພື້ນທີ່ດິສກ໌ບໍ່ພໍສຳລັບການດາວໂຫຼດນີ້ |  |  |  |
| P3 | errors.DOWNLOAD_FAILED | Error banners and messages · error · max 240 | The download failed. Check the internet connection, then try again. | ດາວໂຫຼດບໍ່ສຳເລັດ ກວດສອບອິນເຕີເນັດ ແລ້ວລອງໃໝ່ |  |  |  |
| P3 | errors.FORBIDDEN_ORIGIN | Error banners and messages · error · max 344 | The app server refused this request because it did not come from the app's own address. Open http://127.0.0.1:8765, or, when using the dev server (port 5173), start the backend with DEV_ORIGIN=http://localhost:5173. | ເຊີບເວີຂອງແອັບປະຕິເສດຄຳຂໍນີ້ ເພາະບໍ່ໄດ້ມາຈາກທີ່ຢູ່ຂອງແອັບເອງ ໃຫ້ເປີດ http://127.0.0.1:8765 ຫຼື ຖ້າໃຊ້ dev server (ພອດ 5173) ໃຫ້ເປີດ backend ພ້ອມ DEV_ORIGIN=http://localhost:5173 |  |  |  |
| P3 | errors.IMPORT_TOO_LARGE | Error banners and messages · error · max 240 | This file is too large to import. | ໄຟລ໌ໃຫຍ່ເກີນກວ່າຈະນຳເຂົ້າໄດ້ |  |  |  |
| P3 | errors.INVALID_DATE_RANGE | Error banners and messages · error · max 240 | The start date is after the end date. | ວັນທີເລີ່ມຢູ່ຫຼັງວັນທີສິ້ນສຸດ. |  |  |  |
| P3 | errors.INVALID_FORMAT | Error banners and messages · error · max 240 | This file format is not supported. | ບໍ່ຮອງຮັບຮູບແບບໄຟລ໌ນີ້ |  |  |  |
| P3 | errors.INVALID_PARAM | Error banners and messages · error · max 240 | The value for {{key}} is out of range. | ຄ່າຂອງ {{key}} ຢູ່ນອກຂອບເຂດທີ່ຮັບໄດ້ |  |  |  |
| P3 | errors.INVALID_SETTING | Error banners and messages · error · max 240 | The value for {{key}} is not valid. | ຄ່າຂອງ {{key}} ບໍ່ຖືກຕ້ອງ |  |  |  |
| P3 | errors.INVALID_TAG | Error banners and messages · error · max 240 | A tag can be at most 40 characters. | ແທັກຍາວໄດ້ບໍ່ເກີນ 40 ຕົວອັກສອນ |  |  |  |
| P3 | errors.NOT_AN_ANSWER | Error banners and messages · error · max 240 | Only the model's answers can be rated or corrected. | ໃຫ້ຄະແນນ ຫຼື ແກ້ໄດ້ສະເພາະຄຳຕອບຂອງໂມເດວ. |  |  |  |
| P3 | errors.NOT_FOUND | Error banners and messages · error · max 240 | The app could not find what was requested. | ແອັບບໍ່ພົບສິ່ງທີ່ຮ້ອງຂໍ |  |  |  |
| P3 | errors.NOT_SUPPORTED | Error banners and messages · error · max 240 | {{provider}} does not support this action. | {{provider}} ບໍ່ຮອງຮັບການເຮັດວຽກນີ້ |  |  |  |
| P3 | errors.TTS_EMPTY | Error banners and messages · error · max 240 | There is no text to read aloud. | ບໍ່ມີຂໍ້ຄວາມໃຫ້ອ່ານອອກສຽງ |  |  |  |
| P3 | errors.TTS_UROMAN_REQUIRED | Error banners and messages · error · max 240 | The Lao voice needs the uroman package. Run "pip install uroman" in llm-backend, then restart the app. | ສຽງພາສາລາວຕ້ອງໃຊ້ແພັກເກດ uroman ແລ່ນ "pip install uroman" ໃນ llm-backend ແລ້ວເປີດແອັບໃໝ່ |  |  |  |
| P3 | errors.UNKNOWN_PROVIDER | Error banners and messages · error · max 240 | Unknown provider {{provider}}. | ບໍ່ຮູ້ຈັກຜູ້ໃຫ້ບໍລິການ {{provider}} |  |  |  |
| P3 | errors.UNKNOWN_SETTING | Error banners and messages · error · max 240 | The setting {{key}} does not exist. | ບໍ່ມີການຕັ້ງຄ່າ {{key}} |  |  |  |
| P3 | languages.en | Language names (Settings, voice language) · option · max 40 | English | English |  |  |  |
| P3 | languages.lo | Language names (Settings, voice language) · option · max 40 | ລາວ (Lao) | ລາວ (Lao) |  |  |  |
| P3 | languages.th | Language names (Settings, voice language) · option · max 40 | ไทย (Thai) | ไทย (Thai) |  |  |  |
| P3 | system.copySpecs | Settings > System card · button · max 20 | Copy specs | ສຳເນົາສະເປັກ |  |  |  |
| P3 | system.coresThreads | Settings > System card · label · max 58 | {{cores}} cores, {{threads}} threads | {{cores}} ຄອ, {{threads}} ເທຣດ |  |  |  |
| P3 | system.cpu | Settings > System card · button · max 20 | Processor | ໜ່ວຍປະມວນຜົນ |  |  |  |
| P3 | system.disk.data | Settings > System card · button · max 29 | Storage (app data) | ພື້ນທີ່ (ຂໍ້ມູນແອັບ) |  |  |  |
| P3 | system.diskFree | Settings > System card · label · max 68 | {{drive}} {{free}} GB free of {{total}} GB | {{drive}} ຫວ່າງ {{free}} GB ຈາກ {{total}} GB |  |  |  |
| P3 | system.disk.lmstudio | Settings > System card · label · max 42 | Storage (LM Studio models) | ພື້ນທີ່ (ໂມເດວ LM Studio) |  |  |  |
| P3 | system.disk.ollama | Settings > System card · label · max 40 | Storage (Ollama models) | ພື້ນທີ່ (ໂມເດວ Ollama) |  |  |  |
| P3 | system.graphics | Settings > System card · button · max 20 | Graphics | ກາດຈໍ |  |  |  |
| P3 | system.hint | Settings > System card · tooltip · max 120 | A value that cannot be read shows "Not available" with the reason. | ຄ່າທີ່ອ່ານບໍ່ໄດ້ຈະສະແດງ "ບໍ່ມີຂໍ້ມູນ" ພ້ອມເຫດຜົນ |  |  |  |
| P3 | system.inUse | Settings > System card · button · max 31 | {{percent}}% in use | ໃຊ້ຢູ່ {{percent}}% |  |  |  |
| P3 | system.memory | Settings > System card · button · max 20 | Memory | ໜ່ວຍຄວາມຈຳ |  |  |  |
| P3 | system.reasons.NO_NVIDIA_GPU | Settings > System card · label · max 47 | no NVIDIA GPU or driver found | ບໍ່ພົບກາດຈໍ ຫຼື ໄດເວີ NVIDIA |  |  |  |
| P3 | system.reasons.NOT_LOADED | Settings > System card · button · max 20 | not loaded | ຍັງບໍ່ໄດ້ໂຫຼດ |  |  |  |
| P3 | system.reasons.NVML_ERROR | Settings > System card · label · max 52 | the NVIDIA driver did not answer | ໄດເວີ NVIDIA ບໍ່ຕອບສະໜອງ |  |  |  |
| P3 | system.reasons.NVML_MISSING | Settings > System card · label · max 52 | the GPU library is not installed | ຍັງບໍ່ໄດ້ຕິດຕັ້ງໄລບຣາຣີສຳລັບກາດຈໍ |  |  |  |
| P3 | system.reasons.READ_FAILED | Settings > System card · button · max 28 | could not be read | ອ່ານຄ່າບໍ່ໄດ້ |  |  |  |
| P3 | system.temperature | Settings > System card · button · max 20 | {{value}} °C | {{value}} °C |  |  |  |
| P3 | system.title | Settings > System card · heading · max 40 | System | ລະບົບ |  |  |  |
| P3 | system.unknownName | Settings > System card · button · max 21 | Unknown model | ບໍ່ຮູ້ລຸ້ນ |  |  |  |
| P3 | system.usedOfGB | Settings > System card · label · max 50 | {{used}} of {{total}} GB in use | ໃຊ້ຢູ່ {{used}} ຈາກ {{total}} GB |  |  |  |
| P3 | system.vramOf | Settings > System card · label · max 47 | {{used}} of {{total}} GB VRAM | VRAM {{used}} ຈາກ {{total}} GB |  |  |  |
