# Giresun FPS

Tarayıcı tabanlı, CS tarzı 3D FPS prototipi. **Vite + Three.js**, sahne: **Giresun Kalesi** greybox haritası.

## Özellikler

- Pointer lock FPS kamera, WASD / zıpla / sessiz yürüme
- AK tarzı viewmodel tüfek, recoil, muzzle flash, raycast isabet izleri
- Giresun Kalesi greybox (tepe, sur, yol, merdiven, deniz, dağlar)
- Kale avlusunda 3 düşman bot (aggro, ateş, can, ölüm)

## Kurulum

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Kontroller

| Girdi | Aksiyon |
|-------|---------|
| W A S D | Hareket |
| Mouse | Bakış |
| Space | Zıpla |
| Shift | Sessiz yürü |
| Sol tık | Ateş |
| R | Şarjör |
| Esc | İmleci serbest bırak |

## Kaynak yapısı

```
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.js
    ├── config.js
    ├── styles/main.css
    └── game/
        ├── input.js
        ├── player.js
        ├── weapon.js
        ├── enemies.js
        ├── collision.js
        └── world.js
```

## Lisans

Özel / eğitim projesi.
