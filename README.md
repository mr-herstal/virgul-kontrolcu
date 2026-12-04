# virgul-kontrolcu
Tamamen Ücretsiz Açık kaynaklı bir yardımcı eklentidir VSC'da çalışır.
Kod içindeki eksik virgülleri tespit etmeye yardımcı olan, açık kaynaklı ve geliştirmeye açık bir VS Code eklentisidir.

## Ne İşe Yarar?
* Açık veya seçili kod alanında regex tabanlı desen taraması yaparak eksik virgül ihtimallerini yakalar.
* Sonuçları VS Code içindeki **Output** panelinde anlaşılır şekilde gösterir.

## Kurulum (`nasıl kullanılır.txt` / `.vsix`)
1. Eklenti paketini (`.vsix`) indir.
2. VS Code'u aç ve **Extensions** (`Ctrl+Shift+X`) paneline gir.
3. Üstteki **`...`** menüsünden **Install from VSIX...** seçeneğine tıklayıp dosyayı seç.
4. Eklenti aktif olduktan sonra komut veya tarama adımlarını `nasıl kullanılır.txt` dosyasındaki yönergelere göre uygula.

## Katkı ve Kurcalama
Proje **MIT License** ile açıktır; kurcalayabilir, yeni kurallar ekleyebilir veya tarama mantığını dilediğin gibi geliştirebilirsin:
* Tarama ve çıktı mantığı: `extension.js`
* Eklenti ayarları ve komut tanımları: `package.json`

Geliştirdiğin fikirleri **Pull Request** veya **Issue** üzerinden paylaşabilirsin.
