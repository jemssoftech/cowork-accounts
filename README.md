# CoWork Accounts — Co-working space hisab portal

Ye ek simple web app hai jisme ye sab hota hai:
- **Money In / Money Out** — bade buttons, 10 second me entry
- **Coworkers** — har coworker ki alag seat price aur seats ki sankhya
- Har month **kis coworker ka rent pending hai**, aur ek click me "Collect"
- **3 partners**: kisne payment receive ki, kisne kharcha kiya
- **Month-end settlement** — kaun kisko kitna dega, apne aap calculate hota hai
- CSV export (Excel / Google Sheets ke liye), JSON backup / restore
- Mobile responsive, admin login

Ye **GitHub Pages par free** chalta hai. Koi server, hosting ya dusra database nahi chahiye.

---

## 1) Live link

- **App:** https://jemssoftech.github.io/cowork-accounts/
- **Code (public, isme koi data nahi):** https://github.com/jemssoftech/cowork-accounts
- **Data (private):** https://github.com/jemssoftech/cowork-data

GitHub Pages on hai. Is repo me koi bhi change push karo, 1-2 minute me site update ho jayegi.

**Login:** User ID `admin`. Password admin ke paas alag se diya gaya hai (code me sirf uska hash hai). Badalna ho to step 3 dekho.

---

## 2) Teeno partners ke phone me same data (GitHub sync)

Sync ke bina data sirf usi phone ke browser me save hota hai. Teeno partners ko same data dekhna hai to private `cowork-data` repo database ki tarah kaam karta hai:

1. Private `cowork-data` repo pehle se bana hua hai. Isme kuch daalne ki zarurat nahi.
2. Token banao: https://github.com/settings/personal-access-tokens/new (ya **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**): **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**:
   - Repository access: **Only select repositories** → `cowork-data`
   - Permissions → Repository permissions → **Contents: Read and write**
   - Expiration apni marzi se rakho (jaise 1 year)
3. App kholo, **Settings → GitHub data sync** me ye bharo:
   - GitHub username `jemssoftech`, repo `cowork-data`, branch `main`, file `data.json`, aur token
   - **Save & Sync** dabao
4. Yahi step teeno partners apne-apne phone me ek baar karein (same token use kar sakte ho).

Isse har entry apne aap `data.json` me save ho jayegi. App kholte hi latest data aa jayega. Upar wala **Synced** button dabakar kabhi bhi manually sync kar sakte ho. Agar do partners ek saath entry karein to bhi koi entry nahi khoti, dono merge ho jaati hain.

> Token sirf us phone ke browser me save hota hai, code me nahi. Token kisi ko share mat karna. Phone kho jaye to GitHub se token delete kar do.

---

## 3) Password badalna

1. App me **Settings → Change password** me naya User ID aur password daalo, phir **Generate** dabao.
2. Ek hash dikhega. GitHub par `config.js` file kholo, edit (pencil icon) karo, `username` aur `passwordHash` replace karke commit karo.
3. 1-2 minute baad naya password chalega.

> Note: Ye login ek basic lock hai (static site hai, server nahi hai). Asli data private repo me token se protected hai, isliye sync wala tareeka safe hai.

---

## 4) Roz ka use

| Kaam | Kaise |
|---|---|
| Coworker ne rent diya | Home par uske naam ke aage **Collect** dabao. Amount apne aap aa jata hai. Kis partner ne paisa liya, woh chuno. |
| Koi aur income (day pass, meeting room) | **Money In**, phir Coworker ki jagah "Other income" chuno |
| Kharcha (light bill, chai, safai…) | **Money Out**, phir category, amount aur kis partner ne pay kiya |
| Galat entry | Entry par tap karo, phir Edit ya Delete |
| Coworker chhod gaya | Coworker kholo aur **Leaving date** daalo (delete mat karo, purana hisab rahega) |
| Month end | Upar month chuno, phir Home par **Month-end settlement** dekho. Paise dene ke baad **Paid ✓** dabao. |

### Mahine ke beech me join: rent kaise banta hai? (30 din ka mahina)
- Har mahina **30 din** ka maana jata hai, aur **1 din = mahine ka rent ÷ 30**.
- Joining date ke **baad** ke din gine jate hai: **15 ko join = 15 din**, 10 ko join = 20 din, 25 ko join = 5 din. **1 tarikh ko join = pura mahina.**
- Chhodne (leaving) ki date tak ke din gine jate hai: 10 ko chhoda = 10 din.
- Example: rent ₹2,000/mahina, 15 ko join → **₹1,000**.
- Money In me **"Dates chuno"** se kisi bhi tareekh se tareekh tak ka rent le sakte ho, jaise 15 Dec – 31 Dec = 15 din = ₹1,000, ya 15 Dec – 15 Jan = 30 din = pura mahina. Agli baar period apne aap pichhli "Kab tak" date se shuru hota hai.

### Settlement kaise calculate hota hai?
- **Profit** = us month ka total income − total expense
- Har partner ka **cash holding** = usne jo income receive ki − jo kharcha usne pay kiya (± partner transfers)
- Har partner ka **share** = profit × uska share % (Settings me set hota hai, default teeno barabar)
- Holding share se zyada hai to woh partner **dega**, kam hai to **lega**. App kam se kam transfers me hisab clear karke dikhata hai.

Example: Profit ₹30,000 hai to har partner ka share ₹10,000. A ke paas ₹25,000 cash hai, B ke paas ₹8,000, C ke paas −₹3,000 (C ne apni jeb se kharcha kiya). To A ko B ko ₹2,000 aur C ko ₹13,000 dene hain.

---

## Files
- `index.html` — page
- `style.css` — design
- `app.js` — poora logic
- `config.js` — admin user ID / password hash
- `.nojekyll` — GitHub Pages ke liye
