# Rovinj Transfers: web za privatne transfere (EN · DE · IT)

Statična višejezična stranica za transfere od i do Rovinja. Stranice generira jedna Node.js skripta, bez frameworka, baze i backenda. Rezervacija se šalje gotovom porukom na WhatsApp, e-mail ili Viber.

> **Domena.** `rovinjtransfers.com` pripada drugoj tvrtki, pa je u `config.js` privremeno upisana adresa `rovinjtransfers.example` (rezervirana domena koja ne vodi nikamo). Kad registrirate svoju domenu, upišite je u `brand.url` i `contact.email`. Isti naziv koriste i drugi prijevoznici u Rovinju, zato podnožje i impresum jasno navode da uslugu pruža Adsy, obrt za usluge.

## Brzi start

```bash
npm install          # jednom
npm run build        # generira dist/
npm run serve        # lokalni pregled na http://localhost:8080
npm run qa           # provjere: poveznice, SEO, jezici, mobitel, konzola
```

Potreban je Node.js 20 ili noviji.

## Što se gdje uređuje

| Što | Gdje |
|---|---|
| Naziv, domena, telefon, WhatsApp, e-mail, radno vrijeme | `config.js` → `brand`, `contact` |
| Podaci obrta (OIB, registar, PDV, licenca) | `config.js` → `company` |
| Cijene i relacije (km, trajanje, cijena berline i vana) | `config.js` → `routes` |
| Vozila (kapacitet, model, fotografija) | `config.js` → `vehicles` |
| Izleti i najam po satu | `config.js` → `excursions`, `hourly` |
| Otkaz, besplatno čekanje, povratna vožnja | `config.js` → `policies` |
| Svi tekstovi stranice | `src/i18n/en.js`, `de.js`, `it.js` |
| Dizajn (boje, fontovi, razmaci) | `src/css/styles.css` |

Nakon svake promjene pokrenite `npm run build`. Vrijednosti označene s `TODO` ili `XXX` su privremene. `npm run qa` ih sve ispiše.

### Cijene

Svaka relacija ima fiksnu cijenu po vozilu, u jednom smjeru. Povratna vožnja je dvostruka cijena (`policies.returnFactor`). Ako novoj relaciji ne upišete cijenu, izračuna se iz formule u `pricing`: osnovica + km × cijena po km, zaokruženo na 5 €.

### Nova relacija

1. Dodajte je u `config.js` → `routes` (id, tip, km, minute, cijena, koordinate `at`).
2. Upišite naziv mjesta u sva tri jezika: `places` u `src/i18n/en.js`, `de.js` i `it.js`.
3. `npm run build`, pa `npm run qa`. Provjera javlja ako nešto nedostaje u nekom jeziku.

### Fotografije

1. Stavite JPG ili PNG u mapu `photos/`: `sedan.jpg`, `van.jpg` i po želji `rovinj-hero.jpg`.
2. `npm i -D sharp && npm run images` napravi WebP datoteke fiksnih dimenzija, bez pomaka sadržaja (CLS).
3. U `config.js` upišite `photo: 'sedan.webp'` kod vozila. Za fotografiju umjesto 3D karte upišite `hero.fallbackImage: 'img/rovinj-hero.webp'`.

Dok fotografija nema, stranica prikazuje nacrtane siluete vozila.

### Promjena naziva ili domene

1. U `config.js` promijenite `brand.name`, `brand.url` i `contact.email`.
2. Slike za dijeljenje na društvenim mrežama sadrže naziv, pa ih generirajte ponovno: `npm i -D playwright && npx playwright install chromium && npm run og`.
3. `npm run build`.

## Kako radi rezervacija i potvrda

1. Gost bira relaciju, datum, putnike, dječje sjedalice i prtljagu. Cijena se odmah prikazuje.
2. Gumb za provjeru zahtjeva (EN „Review request”, DE „Anfrage prüfen”, IT „Controlla la richiesta”) složi poruku s referencom (npr. `RT-261002-K3F9`) i svim podacima. Gost vidi status: *zahtjev spreman → pošalji nama → mi potvrđujemo*.
3. Stranica zahtjev **sama šalje na vaš e-mail** (vidi dolje). Gost vidi „Zahtjev poslan”, a ako slanje ne uspije, ponuđeni su mu gumbi za WhatsApp, e-mail i Viber. U poruci je **link za potvrdu**.
4. Vi otvorite link (na mobitelu, iz WhatsAppa ili e-maila). Otvara se stranica `/potvrda/` s rezervacijom na hrvatskom:
   - **Prihvati vožnju:** po želji upišete vozača, njegov telefon, vozilo i registraciju te poruku. Jednim dodirom gostu šaljete potvrdu **na njegovom jeziku** (WhatsApp ili e-mail).
   - **Dodaj u kalendar:** preuzme se `.ics` datoteka s vožnjom i povratkom, za kalendar na mobitelu.
   - **Odbij ili predloži drugo vrijeme:** gotove poruke „popunjeno”, „predlažemo X sati” ili „nazovite nas”, također na jeziku gosta.
5. Na tom uređaju stranica pamti je li rezervacija potvrđena ili odbijena.

### Prijem zahtjeva na e-mail

Svaki zahtjev stiže na adresu iz `config.js` → `forms.target` (sada `nikolacvitanovic.hr@gmail.com`), preko servisa [FormSubmit](https://formsubmit.co). Ne treba račun ni backend, a radi na bilo kojoj domeni pa se ništa ne mijenja kad spojite svoju. E-mail sadrži referencu, relaciju, datum, cijenu, kontakt gosta, cijelu poruku i **link za potvrdu**. „Odgovori” ide izravno gostu. Ako je gost upisao e-mail, dobiva i potvrdu o primitku na svom jeziku.

**Jednokratna aktivacija (obavezno):** nakon objave pošaljite jedan probni zahtjev s same stranice. FormSubmit će na `forms.target` poslati e-mail s linkom za aktivaciju. Kliknite ga jednom. Do aktivacije slanje ne prolazi, a gost vidi gumbe za ručno slanje. Provjerite i mapu Spam.

Adresa se vidi u kodu stranice. Za zaštitu od spama, nakon aktivacije FormSubmit prikaže nasumični ID: upišite ga u `forms.target` umjesto e-maila.

Podaci gostiju prolaze kroz FormSubmit (SAD). To je navedeno u politici privatnosti, a pravnik neka provjeri je li dovoljno za GDPR.

Podaci rezervacije putuju unutar samog linka, u dijelu iza znaka `#`, koji se nikad ne šalje poslužitelju. Zato sustav radi bez baze i bez backenda. Ograničenje je da nema zajedničkog popisa rezervacija ni automatskih e-mailova. Ako to zatreba, može se dodati mali backend, npr. Cloudflare Workers i servis za slanje e-mailova.

Stranica ne sprema podatke gostiju i nema kolačića za praćenje.

## Objava na Vercel

Sve postavke su u `vercel.json`, pa u Vercelu ništa ne upisujete ručno.

1. Na vercel.com odaberite **Add New → Project** i uvezite (Import) GitHub repozitorij `nikolaus22345/rovianj-transfers`.
2. Framework Preset ostaje **Other**. Build naredba (`npm run build`) i izlazna mapa (`dist`) čitaju se iz `vercel.json`. Kliknite **Deploy**.
3. Za minutu je stranica na adresi `….vercel.app`. Svaki push na granu `main` objavljuje novu verziju. Ostale grane dobivaju zasebnu pregledsku adresu, a Vercel je označava s `noindex`, pa je tražilice ne indeksiraju.
4. Vlastita domena: **Settings → Domains → Add**, pa DNS zapisi koje Vercel prikaže.
5. Upišite domenu u `config.js` → `brand.url` (i adresu u `contact.email`) i pushajte.

Dok je u `brand.url` privremena adresa, canonical, hreflang, sitemap i `robots.txt` automatski koriste glavnu adresu projekta na Vercelu. Nakon dodavanja domene pokrenite novi deploy (Deployments → Redeploy), da se adrese osvježe. Adresu možete zadati i varijablom okruženja `SITE_URL` (Settings → Environment Variables), ona ima prednost pred `config.js`.

`vercel.json` još postavlja:
- završnu kosu crtu na svim adresama (`/prices` → `/prices/`)
- dugo keširanje JS-a i fontova (imena datoteka sadrže hash, pa se nova verzija uvijek učita)
- sigurnosna zaglavlja i `noindex` za stranicu `/potvrda/`
- preusmjeravanje `/en/…` na korijen, jer je engleski na `/`

## Drugi hosting

**Cloudflare Pages ili Netlify:** build naredba `npm run build`, izlazna mapa `dist`. Datoteka `_headers` postavlja keširanje i sigurnosna zaglavlja.

**Klasični hosting (cPanel, Apache, LiteSpeed):** pokrenite `npm run build` i prenesite **sadržaj** mape `dist/` u `public_html/`. Datoteka `.htaccess` preusmjerava na HTTPS i na adrese sa završnom kosom crtom.

Na Vercelu se `_headers` i `.htaccess` ne generiraju, jer tu ulogu ima `vercel.json`.

## Nakon objave

- u Google Search Console dodajte `https://vasadomena.com/sitemap.xml`
- otvorite Google Business Profile za Rovinj i tamo prikupljajte recenzije (stranica ih ne izmišlja)

## Izgled

Tamnoplava podloga (#0F172A) i šampanjsko zlato kao naglasak. Za izvornu jantarnu boju (#F59E0B) promijenite `--gold-rgb` i `--amber` na vrhu `src/css/styles.css`, i `AMBER` u `src/js/hero3d.js`.

## Struktura

```
config.js              jedina datoteka koju redovno mijenjate
build.mjs              generator stranica
vercel.json            postavke za Vercel (build, zaglavlja, preusmjeravanja)
src/lib/env.js         adresa stranice iz SITE_URL ili s Vercela
src/i18n/              tekstovi: en.js, de.js, it.js
src/templates/         HTML predlošci
src/css/styles.css     dizajn
src/js/main.js         izbornik, kalkulator, rezervacija
src/js/hero3d.js       3D karta (Three.js), učitava se naknadno
src/js/operator.js     stranica za potvrdu vožnje (/potvrda/)
src/i18n/operator-hr.js   tekstovi stranice za potvrdu
src/data/              obala i granice (Natural Earth, javna domena)
src/static/            fontovi (OFL), ikone, slike za dijeljenje
scripts/               qa, serve, images, og, icons, geodata
dist/                  gotova stranica (generira je build, nije u gitu)
```

## Tehničke napomene

- **URL-ovi:** engleski je na korijenu (`/`, `/prices/`, `/pula-airport-transfer/`), njemački i talijanski na `/de/` i `/it/` s lokaliziranim adresama (npr. `/de/flughafentransfer-pula/`). Nema automatskog preusmjeravanja prema jeziku preglednika, jer ga Google ne preporučuje. Jezik se bira preko EN · DE · IT u zaglavlju. Koji jezik ide na korijen, određuje `defaultLanguage` u `config.js`. Svaka adresa završava kosom crtom.
- **SEO:** canonical, hreflang (uključujući x-default), sitemap s jezičnim alternativama, Open Graph slike po jeziku.
- **Strukturirani podaci:** schema.org nema tip „AirportTransferService”. Zato se koristi `LocalBusiness` s katalogom ponuda (`TaxiService`), `Service` sa `serviceType: "Airport transfer"` na stranicama ruta, te `FAQPage` i `BreadcrumbList`.
- **AI tražilice:** `robots.txt` izričito dopušta GPTBot, ClaudeBot, PerplexityBot, Google-Extended i druge. `llms.txt` daje sažetak s cijenama.
- **3D karta:** učitava se tek kad je stranica prikazana. Rezolucija je ograničena na DPR 1,5, a karta se pauzira izvan ekrana i u pozadinskoj kartici. Bez WebGL-a ili uz štednju podataka ostaje statična SVG karta istog izgleda, ili vaša fotografija ako je postavljena.
- **Brzina:** fontovi su podskupljeni i na vlastitom poslužitelju (nema Google Fonts, što je važno za GDPR u Njemačkoj). CSS je ugrađen u stranicu. U simulaciji mobitela (4G, usporen CPU) LCP je oko 0,5 do 0,7 s, CLS 0.
- **Pregled bez poslužitelja:** `npm run preview` generira mapu `preview/` s relativnim poveznicama. Radi s bilo koje adrese.

## Prije objave provjerite

- [ ] konačni naziv i domena (`config.js`), zatim `npm run og`
- [ ] telefon, WhatsApp i Viber broj (upisani: +385 97 601 9558)
- [ ] probni zahtjev nakon objave i klik na aktivacijski link u e-mailu (`forms.target`)
- [ ] OIB, upis u registar, PDV status, broj licence za prijevoz putnika, kućni broj adrese
- [ ] stvarne cijene za relacije i izlete
- [ ] modeli vozila i fotografije, marka vozila u `brand.fleet`
- [ ] pogodnosti navedene na stranici „Fleet”: voda i punjači u vozilu, vozači u poslovnoj odjeći (obrišite što ne nudite, u `src/i18n/*.js` → `fleet.standards`)
- [ ] pravni tekstovi (impresum, privatnost, uvjeti) su predlošci, dajte ih pravniku na provjeru
