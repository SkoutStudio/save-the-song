# Save the Song by Skout Studio – γεννήτρια σελίδων

Μια παραγγελία = ένα αρχείο JSON στο `orders/`. Μία εντολή φτιάχνει όλη τη σελίδα:

```
python3 generator/build.py generator/orders/emma-james.json
```

Βγαίνει στον φάκελο `<slug>/` στη ρίζα του repo (λινκ: `https://<slug>.savethesong.com/`): `index.html`, εξώφυλλο, εικόνα κλειδώματος, προεπισκόπηση λινκ (og.jpg),
favicon με τα αρχικά, αρχείο ημερολογίου (.ics) και τραγούδι. Μετά: commit + push και είναι online.

**Ίδια ονόματα:** αν το `<slug>` υπάρχει ήδη για άλλο ζευγάρι (άλλη ημερομηνία γάμου), η σελίδα δεν σβήνεται·
το νέο ζευγάρι παίρνει `<slug>-<έτος>`, μετά `<slug>-<ηημμ>`, μετά `<slug>-2`… και το νέο slug γράφεται πίσω στο order.json.
Το ίδιο ζευγάρι (ίδια ημερομηνία) κρατά το λινκ του όταν ξαναφτιάχνεται η σελίδα.

## Πεδία παραγγελίας

| πεδίο | τι είναι | παράδειγμα |
|---|---|---|
| `slug` | το τέλος του λινκ | `"emma-james"` |
| `lang` | `el` ή `en` | `"en"` |
| `names` | τα δύο ονόματα | `["Emma", "James"]` |
| `date` | ημερομηνία γάμου | `"2027-09-18"` |
| `place` / `place_phrase` | τόπος / φράση για τους στίχους | `"Santorini"` / `"in Santorini"`, `"στο Ναύπλιο"` |
| `palette` | `navy`, `sage`, `rose`, `wine`, `black` | `"rose"` |
| `cover_style` | `natural` (φυσικά χρώματα) ή `tinted` (ασπρόμαυρη με χρώμα παλέτας) | `"natural"` |
| `photo` / `photo_focus` | φωτογραφία / ποιο σημείο να κρατήσει στο τετράγωνο κόψιμο | `"../photos/x.jpg"` / `"50% 40%"` |
| `song` | mp3 (από `music/` ή του πελάτη) | `"../music/waltz-g.mp3"` |
| `lyrics` | προαιρετικά δικοί τους 5 στίχοι (`{long_date}`, `{place_phrase}` συμπληρώνονται) | |
| `cues` / `cue_step` | προαιρετικά: χρονισμός στίχων ή κάθε πόσα δευτερόλεπτα αλλάζει στίχος | `7.5` |
| `date_order` | `dmy` (προεπιλογή) ή `mdy` για ΗΠΑ | |
| `sample` | `true` μόνο για δείγματα (βάζει τη γραμμή «Δείγμα · Save the Song») | |
| `credit` | `false` = χωρίς τη γραμμή «Φτιαγμένο με Save the Song» (premium) | |
| `story` | `false` = χωρίς story.jpg / story.mp4 (Instagram story, ~1 λεπτό να φτιαχτεί) | |
| `version` | ανέβασέ το όταν αλλάζεις εικόνες, για να ανανεωθεί η προεπισκόπηση στο Viber/Messenger | `2` |
| `base_url` / `out` | πού θα ζουν οι σελίδες (όταν πάρουμε το domain του brand) | |

## Μουσική βιβλιοθήκη
- `music/waltz-f.mp3` – music box βαλς σε Φα, 96 BPM, 77 δευτ. (`cue_step` 7.5)
- `music/waltz-g.mp3` – music box βαλς σε Σολ, 92 BPM, 81 δευτ. (`cue_step` 7.83)
- `music/marry-you-giannis.mp3` – η διασκευή του Γιάννη στο «Marry You» (ΠΡΟΣΟΧΗ: γνωστό τραγούδι τρίτου, θέλει άδεια για εμπορική χρήση)

Χρειάζεται: Python 3.9+ με Pillow, ffmpeg/ffprobe, Node με Playwright.

## Instagram story

Κάθε σελίδα βγάζει και `story.jpg` (εικόνα) και `story.mp4` (βίντεο ~20″ με το τραγούδι και τους στίχους),
1080×1920. Στείλ' τα στο ζευγάρι μαζί με το λινκ: ανεβάζουν το βίντεο στο story και βάζουν
**link sticker** με το λινκ της σελίδας στο κενό κάτω μέρος.
