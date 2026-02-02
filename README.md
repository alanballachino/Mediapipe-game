# NEON BLADE

A cyberpunk-themed hand tracking game built with MediaPipe Hands. Slice through digital constructs using gesture-based controls in this unique take on the slicing game genre.

## Features

### Gesture-Based Controls
Unlike traditional slicing games, NEON BLADE uses different hand gestures to activate special abilities:

| Gesture | Action | Effect |
|---------|--------|--------|
| **Index Finger** | Precision Slice | Smaller hit radius but 2x points |
| **Open Palm** | Wide Slash | Larger hit radius, hits multiple targets |
| **Closed Fist** | Shield Mode | Blocks virus packets without taking damage |
| **Peace Sign** | Chain Lightning | Connects and destroys all same-colored orbs |

### Game Objects

- **Data Orbs** (Cyan/Magenta/Green) - Standard targets, slice for points
- **Virus Packets** (Red) - Avoid these! Use shield to block them
- **Firewall Nodes** (Orange) - Requires both hands to slice for bonus points
- **Chain Orbs** (Purple) - Use chain lightning to link multiple together

### Power-Ups

- **Double Points (x2)** - Yellow orb, doubles all points for 5 seconds
- **Slow Motion (<<)** - Cyan orb, slows down all orbs for 5 seconds
- **System Repair (+)** - Green orb, restores 30% health

### Scoring System

- Base points per orb
- Combo multiplier (up to x20)
- Gesture bonuses (precision = 2x, wide = 0.5x)
- Chain lightning bonus for multiple hits

## How to Play

1. Open `index.html` in a modern web browser (Chrome recommended)
2. Click "INITIALIZE SYSTEM" to start
3. Allow camera access when prompted
4. Use hand gestures to slice orbs and avoid viruses
5. Maintain combos for higher scores
6. Don't let your system integrity reach 0!

## Running the Game

### Easiest Way (with Node.js installed)

**Windows:** Double-click `start.bat`

**Mac/Linux:** Run `./start.sh`

This will start a local server and open your browser automatically.

### Alternative Methods

```bash
# Using the included server script
node serve.js

# Using npx (no installation needed if you have Node.js)
npx serve

# Using VS Code
# Install "Live Server" extension, right-click index.html -> "Open with Live Server"
```

### Why Do I Need a Server?

Browsers restrict camera access when opening files directly (`file://`) for security. A local server (`http://localhost`) enables camera permissions needed for hand tracking.

## Requirements

- Modern web browser with WebGL support
- Webcam
- Good lighting for optimal hand tracking

## Technology Stack

- **MediaPipe Hands** - Real-time hand tracking
- **HTML5 Canvas** - Game rendering
- **Vanilla JavaScript** - Game logic
- **CSS3** - Cyberpunk UI styling

## Tips

- Keep your hand in frame and well-lit
- Use precision mode for single high-value targets
- Switch to shield when viruses appear
- Chain lightning is great for groups of same-colored orbs
- Use both hands for firewall nodes

## Deploy to Cloudflare Pages

### Via GitHub (Auto-deploy on push)
1. Push this repo to GitHub
2. Go to [Cloudflare Pages](https://pages.cloudflare.com/)
3. Create project → Connect to Git → Select repo
4. Build settings:
   - **Build command:** (leave empty)
   - **Build output directory:** `/`
5. Deploy

### Via Wrangler CLI
```bash
npm install -g wrangler
wrangler login
wrangler pages deploy ./ --project-name=neon-blade
```

### Via Direct Upload
1. Cloudflare Dashboard → Pages → Create project → Direct Upload
2. Upload: `index.html`, `styles.css`, `game.js`
3. Deploy

Your game will be live at `https://neon-blade.pages.dev`

## License

MIT License
