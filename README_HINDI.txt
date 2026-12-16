LUDO BAAZ - BACKEND STARTER

Is ZIP me kya hai?
- server.js: Node.js + Socket.IO lobby server
- package.json: zaroori packages aur start command

YE ABHI KYA KARTA HAI?
- 2 ya 4 players ke liye Quick Match lobby
- Private room banana aur room code se join karna
- Player ready status aur match-start event
- Player disconnect hone par event

YE ABHI KYA NAHI KARTA?
- Ludo dice/pawn moves ka authoritative game engine nahi
- Database, login, coins, ads, payments ya cloud save nahi
- Public internet par deploy nahi hai
- Android app se abhi connect nahi hai

CHALANE KE LIYE COMPUTER PAR:
1. Node.js LTS install karein.
2. Is folder me terminal/command prompt kholein.
3. npm install
4. npm start
5. Browser me http://localhost:3000 kholein.

Mobile par ZIP dekhna ya extract karna server ko start nahi karta. Server ko chalane/deploy karne ke liye computer ya cloud hosting ki zaroorat hogi.

Socket events:
Client -> quick-match {capacity:2|4,name}
Client -> create-room {capacity:2|4,name}
Client -> join-room {code,name}
Client -> player-ready true/false
Server -> connected, room-updated, match-start, player-disconnected

Yeh development starter hai, production-ready secure server nahi. Production se pehle authentication, rate limits, persistent storage, room expiry, anti-cheat validation aur HTTPS setup zaroori hain.
