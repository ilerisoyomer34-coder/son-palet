# İlerleme

## 0.4.1
- Hız: zemin çizimi sadeleşti, telefon için ayrı hafif ışık yolu, gölgeler her karede yenilenmiyor, küçük parçalar tek çizimde, ekran dışı tanklar çizilmiyor, telefonda yarı boy doku
- Otomatik kalite 1-2 saniyede tepki verir ve bulduğu ayarı hatırlar; güçlü ekran kartı yoksa Orta ayarla başlar
- Ayarlar'da kare hızı (FPS) göstergesi

## 0.4.0
- Yeni harita detayı: 7 ev tipi, kilise, atölye, ahır, taş köprü, çit, duvar, kuyu, araba, fıçı, odun, tabela, lamba, elektrik telleri
- Yeni ağaçlar (ladin, meşe, huş, kavak), çalı, saz, çiçekli çim, ezilen buğday tarlaları
- Yeni zemin, su ve kıyı köpüğü, uzak gölgeler, temas gölgesi, güneş hüzmesi, renk düzeni (Yüksek ve Ultra)
- HD tank paketi (`assets/models/hd`, yaklaşık 20 MB): bilgisayarda Yüksek/Ultra'da arka planda iner, Ayarlar'dan kapatılır
- Tanklara çamur, toz ve ıslaklık; yeni patlama ve duman; menüde tank görselleri
- Logo, uygulama simgesi ve ana ekrana ekleme desteği (`assets/ui`, `manifest.webmanifest`)
- Görünmeyen nesneler ekran kartına gönderilmiyor

## 0.3.0
- Oda kodu ve davet linkiyle çevrim içi oyun: 8 kişiye kadar, 4'e 4, boş yerlere bot, maça sonradan katılma
- Uçak modu ve uçak modelleri kaldırıldı
- Oda sahibi maçı yürütür (`src/online.js`), bağlantı PeerJS ile kurulur

## 0.2.0
- 10 tank ve 6 uçak Sketchfab modelleriyle (CC BY 4.0). Altay hâlâ kodla üretilen model
- T-62A, Leopard 2A4 ve T-90SM eklendi, araştırma ağacı 5 kademe oldu
- Uçak modu: F-16, F-14, Su-35, 4'e 4, top, güdümlü füze, fişek, büyük uçak hedefleri, 12x12 km arazi

## Çalışan (0.1.0)
- 8 tank, araştırma ağacı, 3 tanklık kadro, 4 kamuflaj, kayıt
- Paletli fizik: teker başına süspansiyon, diferansiyel dönüş, vites, zemine göre tutunma
- Kule/namlu hız sınırı, mermi düşüşü, sekme, 9 modül + mürettebat hasarı, tamir, yangın, iç görünüm
- Yeşil Cephe haritası (yaklaşık 1x1 km), yıkılan bina/ağaç/çit, palet izi, 5 hava durumu
- 4'e 4 bot maçı, 3 bölge, 4 zorluk, Arcade ve Gerçekçi mod
- Garaj, istatistik, ayarlar, tuş atama, dokunmatik ve gamepad

## Bilinen sınırlar
- 10 model dosyası eksik yüklendi, kayıp doku kısımları onarıldı
- Kare hızı gerçek ekran kartında ve telefonda ölçülmedi
- Tek harita var. Deniz, tekrar izleme ve fotoğraf modu yok

## Sıradaki adım
Odayı iki gerçek cihazda denemek, sonra ikinci harita.
