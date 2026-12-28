# Projekat: EV punjači u Srbiji

Web aplikacija koja na interaktivnoj mapi prikazuje punjače za električna vozila u Srbiji koristeći podatke sa [Open Charge Map](https://openchargemap.org) (OCM) servisa. Aplikacija se sastoji iz tri dela:

1. Lambda funkcije (`syncChargers`) koja preuzima podatke sa OCM-a i upisuje ih u DynamoDB tabelu;
2. Lambda funkcije (`getChargers`), dostupne preko HTTP API-ja, koja iz tabele vraća punjače u zadatom gradu;
3. web stranice (`web/`), postavljene u S3 bucket, koja punjače prikazuje na mapi.

Pokreće se lokalno preko Docker Compose-a uz **MiniStack** (`localhost:4566`) i **StackDeck** (`localhost:4577`), u istom okruženju koje je korišćeno na vežbama. Pravi AWS nalog nije potreban.

![Arhitektura projekta](docs/architecture.png)

## Sadržaj repozitorijuma

```text
├── bin/               pomoćne skripte: node, npm i sls se pokreću u Docker-u
├── docs/              šema arhitekture i primer odgovora OCM API-ja (ocm-primer.json)
├── functions/         kod Lambda funkcija (Python)
├── scripts/           upload-web.js (S3 upload) i setup.mjs (automatizovani setup)
├── web/               web stranica (HTML, CSS, JavaScript)
├── serverless.yml     opis svega što se deployuje: Lambde, tabela, bucket, dozvole
├── docker-compose.yml MiniStack (localhost:4566) i StackDeck (localhost:4577)
├── package.json       Serverless Framework i npm skripte
└── .env.example       šablon za .env sa vašim OCM API ključem
```

## Preduslovi

- **Docker** sa Compose v2 (`docker compose version` treba da radi)
  - macOS / Windows: [Docker Desktop](https://www.docker.com/products/docker-desktop/)
  - Linux: Docker Engine i paket `docker-compose-plugin`
- **Chrome ili Firefox** (Safari ne otvara adrese tipa `*.localhost`)
- Besplatan **OCM API ključ**

Node.js, npm, Python, AWS CLI i AWS nalog ne moraju da se instaliraju posebno: sve radi u kontejnerima.

## Pokretanje korak po korak

1. **Pokrenite MiniStack i StackDeck:**

   ```sh
   docker compose up -d
   ```

   StackDeck konzola je dostupna na `http://localhost:4577`.

2. **Instalirajte npm pakete (prvi put):**

   ```sh
   ./bin/npm install
   ```

   Upozorenja `deprecated` i `vulnerabilities` su očekivana za Serverless v3 i bezopasna. Ne pokrećite `npm audit fix --force`.

3. **Napravite OCM API ključ i upišite ga u `.env`:**

   1. Registrujte se na `https://openchargemap.org` (gore desno *Sign In*).
   2. *My Profile* → *My Apps* → *Register an application*, pa kopirajte ključ.
   3. Napravite `.env` iz šablona i upišite svoj ključ u `OCM_API_KEY`:

      ```sh
      cp .env.example .env
      ```

   Fajl `.env` je u `.gitignore`: **svako koristi svoj ključ i on ne sme da se nalazi u kodu niti u repozitorijumu**.

4. **Proverite ključ (opciono):**

   ```sh
   curl "[https://api.openchargemap.io/v3/poi?key=VAS_KLJUC&countrycode=RS&maxresults=2&compact=true&verbose=false](https://api.openchargemap.io/v3/poi?key=VAS_KLJUC&countrycode=RS&maxresults=2&compact=true&verbose=false)"
   ```

5. **Automatsko postavljanje i pokretanje aplikacije:**

   ```sh
   ./bin/npm run setup
   ```

   Skripta `scripts/setup.mjs` automatski, bez ručnog kopiranja fajlova, izvršava:
   - `deploy` (postavljanje infrastrukture iz `serverless.yml`),
   - `invoke -- syncChargers` (punjenje DynamoDB tabele podacima sa OCM-a),
   - `upload` (otpremanje `web/` fajlova u S3 bucket),
   - `url` (ispis aktuelnog API endpoint-a).

   Po želji, isti tok može da se pokrene i ručno (bez `setup` skripte): `./bin/npm run deploy`, zatim `./bin/npm run invoke -- syncChargers`, `./bin/npm run upload` i `./bin/npm run url`.

6. **Provera rada:**

   - Otvorite S3 website URL koji ispiše `upload` u Chrome-u ili Firefox-u.
   - Proverite API preko `curl`-a (adrese pišite pod navodnicima):

     ```sh
     curl "http://<id>.execute-api.localhost:4566/chargers?town=Beograd"
     ```

## Komande

| Komanda | Šta radi |
|---|---|
| `docker compose up -d` / `docker compose down` | Pokreće / zaustavlja MiniStack i StackDeck |
| `./bin/npm run setup` | Kompletan tok: `deploy`, `syncChargers`, `upload`, `url` |
| `./bin/npm run deploy` | Deployuje sve iz `serverless.yml` |
| `./bin/npm run invoke -- <funkcija>` | Ručno pokreće Lambdu, npr. `./bin/npm run invoke -- syncChargers` |
| `./bin/npm run logs -- <funkcija>` | Prikazuje logove Lambde iz poslednjih 10 minuta |
| `./bin/npm run url` | Ispisuje aktuelne API adrese za MiniStack |
| `./bin/npm run upload` | Postavlja `web/` u S3 bucket (`scripts/upload-web.js`) |
| `docker compose down` pa `up -d` | Čist reset od nule (`npm run remove` sa MiniStack-om ne koristiti) |

## `node`, `npm`, `npx` i `sls` bez instaliranja Node-a

Skripte u `bin/` pokreću komande u `node` kontejneru. Po želji ih možete aktivirati u trenutnom terminalu iz foldera projekta:

| Shell | Aktiviranje | Poništavanje |
|---|---|---|
| macOS / Linux (bash, zsh) | `source bin/activate` | `deactivate_node` |
| Windows PowerShell | `.\bin\activate.ps1` | zatvorite prozor |
| Windows cmd.exe | `bin\activate.cmd` | zatvorite prozor |

## Važno o MiniStack-u

- **Sve je u memoriji.** Posle `docker compose down` nema više tabele, Lambdi ni bucket-a; nakon `docker compose up -d` ponovo pokrenite `./bin/npm run setup`.
- **API dobija novi ID** posle svakog restarta MiniStack-a (`http://<id>.execute-api.localhost:4566`).
- Na macOS-u Docker „spava“ zajedno sa računarom, pa i zakazane Lambde tada ne rade.

## Rešavanje problema

| Problem | Rešenje |
|---|---|
| `Cannot connect to the Docker daemon` | Pokrenite Docker Desktop (Linux: `sudo systemctl start docker`) |
| `port is already allocated` (4566 ili 4577) | Zaustavite drugi proces/kontejner koji koristi port |
| ``Inaccessible host: `ministack'`` | MiniStack ne radi: `docker compose up -d` |
| `Variables resolution errored ... env:OCM_API_KEY` | Nedostaje `.env` ili u njemu nema `OCM_API_KEY` |
| `HTTP Error 403: Forbidden` od OCM-a iz Lambde | Proverite `User-Agent` zaglavlje u `urllib.request.Request` |
| `TypeError: Float types are not supported` | Koristite `Decimal` umesto `float` za DynamoDB |
| `Task timed out after 6.00 seconds` | Povećajte `timeout:` kod funkcije u `serverless.yml` |
| Pretraga za grad vraća 0, a punjači postoje | Proverite normalizaciju naziva grada pri upisu i pretrazi |
| `Error: Failed to fetch` / CORS greška | Proverite CORS podešavanja i tačnu adresu u `allowedOrigins` |
| `{"message":"Not Found"}` | Pogrešan API ID posle restarta — proverite `./bin/npm run url` |
| `This site can't be reached` za `*.localhost` | Koristite Chrome ili Firefox |
| Browser preuzima `index.html` | Proverite `ContentType` pri upload-u u S3 |
| Serverless *deprecation* upozorenja | Očekivano za Serverless v3, bezopasno |