# NordPath PWA Icons

This directory should contain the following icon files for the PWA:

## Required Icons

| File | Size | Purpose |
|------|------|---------|
| `icon-72.png` | 72x72 | Android notification |
| `icon-96.png` | 96x96 | Android home screen |
| `icon-128.png` | 128x128 | Chrome Web Store |
| `icon-144.png` | 144x144 | Windows tiles |
| `icon-152.png` | 152x152 | iPad touch icon |
| `icon-180.png` | 180x180 | iPhone touch icon |
| `icon-192.png` | 192x192 | Android home screen (standard) |
| `icon-384.png` | 384x384 | Android splash |
| `icon-512.png` | 512x512 | Android splash (standard) |
| `maskable-192.png` | 192x192 | Android maskable (with safe area padding) |
| `maskable-512.png` | 512x512 | Android maskable (with safe area padding) |

## Splash Screens (iOS)

| File | Size | Device |
|------|------|--------|
| `splash-1125x2436.png` | 1125x2436 | iPhone X/XS/11 Pro |
| `splash-1242x2688.png` | 1242x2688 | iPhone XS Max/11 Pro Max |
| `splash-828x1792.png` | 828x1792 | iPhone XR/11 |
| `splash-1170x2532.png` | 1170x2532 | iPhone 12/13 |
| `splash-1284x2778.png` | 1284x2778 | iPhone 12/13 Pro Max |

## Generation Instructions

You can generate these icons from the `icon.svg` file using:

### Using ImageMagick (CLI)
```bash
# Standard icons
convert icon.svg -resize 192x192 icon-192.png
convert icon.svg -resize 512x512 icon-512.png

# Maskable icons (add padding for safe area)
convert icon.svg -resize 160x160 -gravity center -extent 192x192 maskable-192.png
convert icon.svg -resize 400x400 -gravity center -extent 512x512 maskable-512.png
```

### Using Online Tools
- [Real Favicon Generator](https://realfavicongenerator.net/)
- [PWA Asset Generator](https://github.com/nicknisi/pwa-asset-generator)
- [Maskable.app Editor](https://maskable.app/editor)

## Design Guidelines

- **Standard icons**: Should work on both light and dark backgrounds
- **Maskable icons**: Include 20% safe area padding for adaptive icons
- **Color scheme**: Use the NordPath brand colors (#1E3A5F background, #3B82F6 accent)
- **Simplicity**: Keep the design simple and recognizable at small sizes
