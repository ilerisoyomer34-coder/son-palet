# Son Palet

Tarayıcıda çalışan 3D tank savaşı oyunu. PC (klavye + fare, gamepad) ve telefon (dokunmatik) destekler.

## Çalıştırma
Dosyaları bir web sunucusundan aç (dosyaya çift tıklamak çalışmaz, tarayıcı modülleri engeller):

    cd son-palet
    python3 -m http.server 8000

Sonra http://localhost:8000 adresine git.

## GitHub Pages
1. Bu klasörün içindekileri deponun kök dizinine yükle.
2. Settings > Pages > Branch: main, klasör: / (root).
Derleme adımı yok, three.js `vendor/` içinde hazır.

## Yapı
- `src/config.js` tüm ayarlar: tanklar, mermiler, zeminler, modlar, zorluk, kalite
- `src/tank.js` paletli fizik, süspansiyon, kule, zırh kutuları
- `src/damage.js` delme, sekme, iç parça ve mürettebat hasarı
- `src/game.js` maç kuralları, mermiler, kamera
- `src/online.js` oda kodu ve çevrim içi maç (PeerJS)
- `src/ai.js` yol bulma ve bot kararları
- `src/terrain.js`, `props.js`, `sky.js` harita, orman, köy, hava
- `src/build.js` binalar ve eşyalar, `flora.js` ağaç/çim/ekin, `assets.js` dokular, `post.js` görüntü efektleri
- `src/tankmodel.js`, `garage.js`, `fx.js`, `audio.js`, `hud.js`, `xray.js`, `ui.js`, `input.js`

Değerler oyun dengesi içindir, gerçek teknik veri değildir.
