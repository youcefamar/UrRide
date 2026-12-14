<div align="center">
      <h1> <img src="https://cdn-icons-png.flaticon.com/128/4277/4277508.png"><br/>UrRide</h1>
     </div>
<p align="center"> <a href="https://x.com/arush_singh03" target="_blank"><img alt="" src="https://img.shields.io/badge/Twitter-1DA1F2?style=normal&logo=twitter&logoColor=white" style="vertical-align:center" /></a> <a href="https://www.instagram.com/arushsingh03/" target="_blank"><img alt="" src="https://img.shields.io/badge/Instagram-E4405F?style=normal&logo=instagram&logoColor=white" style="vertical-align:center" /></a> <a href="https://www.linkedin.com/in/arushsingh03}" target="_blank"><img alt="" src="https://img.shields.io/badge/LinkedIn-0077B5?style=normal&logo=linkedin&logoColor=white" style="vertical-align:center" /></a> </p>

# Description
**UrRide** is a modern React Native-based mobile application that delivers seamless, full-featured ride-hailing capabilities. Users can search destinations, select from nearby drivers with real-time ETA and fare estimates, confirm bookings, pay the driver in cash at drop-off, and review trip history.

> 📖 **Full Feature Documentation:** See [URRIDE_FEATURES.md](docs/URRIDE_FEATURES.md) for a detailed list of all platform features and upcoming AI integrations.

# Features

# User Authentication (Clerk):

- Secure and scalable user authentication with Clerk.
- Support for multiple authentication methods including email, password, and social logins (Google, Facebook, etc.).
- Account management features such as profile updates, password resets, and two-factor authentication.

# Location and Navigation (Google Maps APIs):

- Real-time location tracking using Google Maps.
- Display of available drivers and user location on the map.
- Route suggestions, distance calculations, and estimated time of arrival (ETA).
- Integration of location-based features like pickup and drop-off point selection.

# Cash rides in Algeria

Riders see the same DZD fare across drivers. Pickup time is separate. Quotes last five minutes. The development rates are 100 DZD plus 30 DZD/km and 5 DZD/min, with a 200 DZD minimum and rounding to the nearest 10 DZD. Edit [the server rates](lib/fares.server.ts) and increment their version when changing prices.

# Database Management (NeonDB):

- Cloud-based database with NeonDB for managing user, driver, and ride data.
- Real-time data synchronization and offline support.
- Efficient data handling with support for complex queries and relationships.

# Styling and UI (TailwindCSS):

- Modern and responsive UI with TailwindCSS.
- Predefined and custom styles for a consistent and visually appealing design.
- Mobile-first approach to ensure smooth performance on all devices.
- 
# Screenshots
<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 200px;">
 <h2> Landing Page </h2><br><p align="center" ><img src="https://github.com/arushsingh03/uber-clone/blob/main/assets/screenshots/Landing%20Page%201.jpg" style="width: 320px; height: 700px;">
 <img src = "https://github.com/arushsingh03/uber-clone/blob/main/assets/screenshots/Landing%20Page%202.jpg" style="width: 320px; height: 700px;"> 
 <img src = "https://github.com/arushsingh03/uber-clone/blob/main/assets/screenshots/Landing%20Page%203.jpg" style="width: 320px; height: 700px;"></p>
 <h2> Sing-Up & Home Screen Page </h2><br> <p align="center" ><img src="https://github.com/arushsingh03/uber-clone/blob/main/assets/screenshots/Sign%20Up%20Interface.jpg" style="width: 320px; height: 700px;">
 <img src="https://github.com/arushsingh03/uber-clone/blob/main/assets/screenshots/Home%20Page.jpg" style="width: 320px; height: 700px;">
</p>
<h2> Profile Page </h2><br><p align="center" ><img src="https://github.com/arushsingh03/uber-clone/blob/main/assets/screenshots/Profile%20Page.jpg" style="width: 320px; height: 700px;"></p>
</div>

# Tech Used
 ![React Native](https://img.shields.io/badge/react_native-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB) ![Postgres](https://img.shields.io/badge/postgres-%23316192.svg?style=for-the-badge&logo=postgresql&logoColor=white) ![Expo](https://img.shields.io/badge/expo-1C1E24?style=for-the-badge&logo=expo&logoColor=#D04A37) ![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white) ![NPM](https://img.shields.io/badge/NPM-%23000000.svg?style=for-the-badge&logo=npm&logoColor=white) ![JavaScript](https://img.shields.io/badge/javascript-%23323330.svg?style=for-the-badge&logo=javascript&logoColor=%23F7DF1E) ![HTML5](https://img.shields.io/badge/html5-%23E34F26.svg?style=for-the-badge&logo=html5&logoColor=white) ![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
      
# Set up the project locally on your machine.:
#### Prerequisites
Make sure you have the following installed on your machine:
- [git]("https://github.com/")
- [Node js]("https://nodejs.org/en")

#### Clone the Respsitory:
`git clone https://github.com/arushsingh03/uber-clone`
#### Installation
Install the project dependencies using npm:
`npm install`

### Test on an iPhone with Expo Go

Use Node 24 and Expo Go for SDK 58. Install dependencies with `npm ci` and configure the environment and local database below. Connect the iPhone and computer to the same private Wi-Fi network.

```sh
npm run db:up
npm run iphone
```

Scan the terminal QR code using the iPhone Camera, open Expo Go and allow local network access. Keep Expo running. If the phone cannot connect, check that Windows allows Node.js on your private network. The phone connects to Expo, so keep PostgreSQL bound to localhost.

### Local PostgreSQL for development

Start Docker Desktop and put this single line in an untracked `.env.local` at the project root.

```dotenv
DATABASE_URL=postgresql://uber:localdev@127.0.0.1:5433/uber
```

Keep the other services configured in `.env`. Remove any shell-level DATABASE_URL override before starting Expo.

```sh
npm run db:up
npm run android
```

The Expo API runs on the host and connects to Postgres 16. The emulator only calls the API.
Docker initializes the tables and three sample drivers on first startup. The startup script then runs migrations.
Use `docker compose exec db psql -U uber -d uber` to inspect the database.
Run `npm run db:stop` to stop it and retain data in the Docker volume.

To switch back to Neon, remove the DATABASE_URL override from `.env.local` and restart Expo.
Stopping Docker alone leaves the local override in effect.

### API references
| Syntax | Description |
| ----------- | ----------- |
| EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY | Clerk authentication and issuer discovery |
| EXPO_PUBLIC_GOOGLE_API_KEY | Place search and directions |
| GOOGLE_DIRECTIONS_KEY | Optional server-only override for quotes |
| DATABASE_URL | PostgreSQL connection |
| EXPO_PUBLIC_GEOAPIFY_API_KEY | History map thumbnails |

See [local setup and cash booking tests](docs/repository-setup.md).

#### Running Project   
`npx expo start`
 
#### If everything goes well, the app will be running at:
Expo Go mobile app after configuring  

      
<!-- </> with 💛 by readMD (https://readmd.itsvg.in) -->
    
