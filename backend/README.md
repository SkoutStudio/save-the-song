# Παραλαβή παραγγελιών (Google Apps Script) – μία φορά, ~5 λεπτά

1. Άνοιξε https://script.google.com με τον Google λογαριασμό του Skout Studio → **Νέο έργο**.
2. Σβήσε ό,τι έχει και επικόλλησε όλο το `Code.gs`. Αν έχεις ήδη το λινκ πληρωμής του Whop, βάλ' το στο `checkout`.
3. Πάνω, διάλεξε τη συνάρτηση **authorize** → **Εκτέλεση** → δώσε άδειες (Drive και Gmail).
4. **Ανάπτυξη → Νέα ανάπτυξη** → τύπος **Εφαρμογή ιστού**:
   - Εκτέλεση ως: **Εγώ**
   - Ποιος έχει πρόσβαση: **Οποιοσδήποτε**
   → **Ανάπτυξη** → αντέγραψε το **URL της εφαρμογής ιστού** (τελειώνει σε `/exec`).
5. Δώσε μου το URL (και το λινκ του Whop) να τα βάλω στη φόρμα.

Στο Whop, στο λινκ πληρωμής → Advanced Options → **Redirect after checkout**:
`https://skoutstudio.github.io/save-the-song/thanks/`

Κάθε παραγγελία γίνεται φάκελος στο Drive: «Save the Song – παραγγελίες / ημερομηνία slug»
με `order.json`, `photo.jpg`, (`song.*`) και `contact.txt`. Σου έρχεται email.

## Από την παραγγελία στη σελίδα
1. Έλεγξε στο Whop ότι πλήρωσε (ίδιο email).
2. Κατέβασε τον φάκελο στο `generator/orders/private/<slug>/` (δεν ανεβαίνει ποτέ στο GitHub).
3. `python3 generator/build.py generator/orders/private/<slug>/order.json`
4. Commit + push → στείλε στο ζευγάρι το λινκ `https://skoutstudio.github.io/save-the-song/<slug>/`.
