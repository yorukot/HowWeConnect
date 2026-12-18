# How We Connect 搜尋與分享稽核

2026-12-17 檢查。範圍涵蓋 GitHub Pages 的公開回應、SvelteKit 靜態輸出、四種語言、搜尋結果樣本，以及 Chrome 實際載入的頁面。文中的搜尋詞是內容規劃用的假設，沒有使用 Search Console 私有資料或付費關鍵字工具。

## 上線前最重要的一件事

讓 `https://howweconnect.yorukot.me/` 能用有效憑證直接回傳網站。搜尋引擎、分享機器人和訪客都會用到這個網址。只要憑證仍有錯誤，正式站就有可能收不到爬蟲請求，分享圖片也可能無法顯示。

初次檢查時，GitHub 將舊網址 `https://yorukot.github.io/HowWeConnect/` 以 301 導向自訂網域的 HTTP 版本。GitHub Pages API 確認這個網域屬於本專案。DNS 有一筆指向 `185.199.108.153` 的 A 記錄，Pages 的健康檢查回報 `InvalidARecordError` 與 `peer_failed_verification`。以該位址和正確的主機名稱驗證 HTTPS 時，憑證名稱不符。當時 HTTP 首頁回應 200，`robots.txt` 與 `sitemap.xml` 都回應 404。這是稽核當時的快照。

1. 第二輪複查時，Cloudflare 和 Google 的公開 DNS 都已回傳 CNAME `yorukot.github.io.`。GitHub Pages 回報 `has_cname_record`、`is_valid` 和 `is_https_eligible` 均為 true。原有的 A 記錄問題已解決。[GitHub 自訂子網域設定](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
2. 複查時 GitHub Pages 的 `https_certificate` 仍為 null，TLS 憑證名稱與自訂網域不符。待 GitHub 簽發後，先直接驗證 HTTPS 首頁的憑證、回應碼與內容，再啟用 **Enforce HTTPS**。確認 HTTP 會跳轉至同一條 HTTPS 路徑。[GitHub Pages HTTPS 說明](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)與[憑證疑難排解](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/troubleshooting-custom-domains-and-github-pages)
3. 在專案獲准發布後，確認八個正式網址與八張圖片都能公開讀取。若遷移主機，建置前設定 `VITE_SITE_URL`，包含 HTTPS 與完整子路徑。靜態檔案的相對資源路徑可以隨站搬移，對外發布的網址則須在建置時決定。

## 搜尋意圖和頁面定位

同樣是想了解網際網路，有人想直接轉動地球、尋找海纜，有人想核對「每秒多少資料」的估算。搜尋結果裡可見[互動傳輸路徑](https://peabody.kids/how-things-work/internet)、[中文網路原理解說](https://blog.worksbyaaron.com/posts/how-the-internet-works/)、[西文資料旅程教材](https://educaixa.org/microsites/Programa%20BigData/Infografias%20interactivas%20ESP/B1U2_es/interactive/B1U2_viaje_datos_es.html)和[日文衛星通信說明](https://www.kddi.com/parabola/satellite)。選詞優先對應網站能讓讀者完成的事。

| 語言 | 互動版入口與查詢方向 | 閱讀版入口與查詢方向 |
| --- | --- | --- |
| 繁體中文 | `/zh-Hant/`　網際網路如何運作、海底電纜地圖 | `/zh-Hant/guide/`　網路資料如何傳送、全球網路流量 |
| 英文 | `/`　how the internet works in 3D、interactive submarine cable map | `/guide/`　how data travels、internet traffic per second |
| 西班牙文 | `/es/`　cómo funciona internet en 3D | `/es/guide/`　cómo viajan los datos、cables submarinos |
| 日文 | `/ja/`　インターネットの仕組み、3D地球儀 | `/ja/guide/`　データの経路、海底ケーブル、衛星通信 |

互動版從「網際網路如何把我們連在一起？」出發，邀請讀者轉動 3D 地球，探索海底電纜、衛星軌道與各國的數位落差。閱讀版聚焦資料傳輸過程和數字來源。九個章節都有目錄錨點和前往相對應 3D 畫面的連結。各語言閱讀版的正文直接呈現在 HTML，包含計算方式、限制與引用。文案沿用資料估算的性質，避免誤導讀者把模擬當成即時量測。

## 讀者從搜尋結果進站後

- 以「海底電纜」為例，進入繁中閱讀版後，點第四章可到 `#chapter-ocean`。在介紹海纜登陸的段落下方，可直接前往 `#ocean-crossing` 查證資料。每份閱讀版有 75 個這類連結，指向 74 個不同的附註位置，連結文字沿用相應的標題。頁首還能展開 30 節附註的完整目錄，各節末尾可以返回目錄。
- 閱讀版的 JSON-LD 以 [hasPart](https://schema.org/hasPart) 和 [WebPageElement](https://schema.org/WebPageElement) 列出畫面上九個章節的順序、名稱和定位網址。它們仍是同一份文件，sitemap 只收錄閱讀版主網址。
- 在 3D 場景連結附上 HTML 片段，例如 `?step=crossing#step-crossing`。支援 3D 時會播放該幕，停用腳本時瀏覽器可以直接捲動到對應段落。只有 `?step=` 的舊網址需有 JavaScript 才能解析參數。缺少 WebGL 時，也可以切換語言並保留場景位置。
- 複查頁面可見文字，發現三種譯本的「網際網路地圖集」整節沿用英文。已補齊繁中、日文、西文的內文與圖例，並翻譯缺漏的介面文字。原有的九處引用、數據期間和授權聲明均保留。從英文閱讀版回到互動版時，站內連結所選語言優先於較早儲存的偏好。直接造訪首頁仍會套用偏好。[Google 多語網站指南](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)

## 主要改動與判斷依據

| 項目 | 稽核發現與實作 | 驗證方式 |
| --- | --- | --- |
| 標題與摘要 | 原先四語標題只有英文品牌，舊摘要偏重第一章。現在把每頁的主題放在品牌前，摘要沿用頁面實際導言。Google 可能依查詢改寫[標題](https://developers.google.com/search/docs/appearance/title-link)與[摘要](https://developers.google.com/search/docs/appearance/snippet)。 | 比對各頁 title、description、OG、X 及 JSON-LD 的文字。 |
| 正規網址 | 每個語言、每種閱讀方式各有自己的 canonical。操作狀態 `?step=`、`?cable=`、`?inspect`、追蹤參數與片段識別碼不進入正式網址清單。保留分享指定場景的原功能。[Google 正規網址指南](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) | 比對 canonical、og:url、WebPage.url 和 sitemap。以帶查詢字串的網址測試語言切換。 |
| 國際化 | 每個版本連回相同類型的四語頁面，含自己。使用 `en`、`zh-Hant`、`es`、`ja` 和指向英文對應頁的 `x-default`。語言對照維護在 HTML head 一處。[Google 本地化版本指南](https://developers.google.com/search/docs/specialty/international/localized-versions) | 每頁五個完整 alternate URL。一般 HTML 語言連結保持可點擊。 |
| 抓取與導覽 | 原本完整敘事集中在 `noscript` 與動態介面。保留無腳本備援，加入有固定網址的靜態閱讀版，讀者可從自由探索選單底部或備援頁進入。CAIDA 的三筆引用改用完整資料集名稱、日期與網址當作連結文字。[JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) 與[可檢索連結](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) | 停用 JS，逐頁檢查目錄、來源、站內錨點與語言。 |
| 爬蟲檔案 | `robots.txt` 允許抓取並公告 sitemap。`sitemap.xml` 只列八個正式 URL。未取得可靠的頁面修改時間，因此省略 lastmod。部署在子目錄時，爬蟲仍會到主機根目錄尋找 robots.txt。[robots.txt 規格](https://developers.google.com/crawling/docs/robots-txt/create-robots-txt) 與 [Sitemap 指南](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) | 確認兩檔為 200、類型正確、XML 可解析、網址集合完全吻合。 |
| 結構化資料 | JSON-LD 使用 WebSite、WebPage 與 ImageObject，讓頁面連到同一個網站識別碼。主要圖片是頁面上實際可見的地球圖。沒有加入無從驗證的評分、作者、日期或問答。[網站名稱](https://developers.google.com/search/docs/appearance/site-names)、[圖片](https://developers.google.com/search/docs/appearance/google-images) 與[結構化資料政策](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) | 從每份 HTML 讀出 JSON，檢查 URL、語言與頁面文字。這些類型沒有保證觸發特定的複合式搜尋結果。 |

## 社群分享與圖片

每個網址有自己的 1200 × 630 JPEG，使用專案的地球、海纜圖、字型與標誌。卡片顯示語言相符的頁面標題。網站沿用 SVG 圖示，另提供 180 × 180 PNG，方便搜尋結果與手機主畫面使用。[Meta 分享圖建議](https://developers.facebook.com/docs/sharing/webmasters/images/)和 [Google 網站小圖示指南](https://developers.google.com/search/docs/appearance/favicon-in-search)

| 語言 | 互動版 | 閱讀版 | OG 語系 |
| --- | --- | --- | --- |
| 繁體中文 | [預覽](../static/share/tour-zh-Hant.jpg) | [預覽](../static/share/guide-zh-Hant.jpg) | `zh_TW` |
| English | [Preview](../static/share/tour-en.jpg) | [Preview](../static/share/guide-en.jpg) | `en_US` |
| Español | [Vista previa](../static/share/tour-es.jpg) | [Vista previa](../static/share/guide-es.jpg) | `es_ES` |
| 日本語 | [プレビュー](../static/share/tour-ja.jpg) | [プレビュー](../static/share/guide-ja.jpg) | `ja_JP` |

- 依 [Open Graph 規格](https://ogp.me/) 提供網站名稱、類型、標題、描述、正規網址、語系、其他語系、圖片網址、MIME 類型、寬高與替代文字。OG 的地區碼僅用於分享協定，搜尋頁面仍以語言與文字系統區分。
- X 使用 `summary_large_image`，明列標題、摘要、圖片與替代文字。X 原開發者文件網址目前導向入口頁，欄位行為參考[列有舊版文件存檔的技術說明](https://www.septune.dev/guides/twitter-card-not-showing)。沒有指定未經確認的社群帳號。
- 以 `max-image-preview:large` 允許大型圖片預覽。實際選圖、裁切與顯示位置由平台決定。[Google Discover 圖片建議](https://developers.google.com/search/docs/appearance/google-discover)
- 原先的左右配置在置中裁成正方形時會切掉字首。新版把標誌、品牌和當地語言標題都放在中間 560 像素內。產圖程式會檢查文字溢出，確保置中裁成 630 × 630 仍能讀到完整標題。
- 改動標題、字型、地球素材、圖示或新增語言後，依[開發指南的步驟](development.md#search-and-link-previews)重建卡片。JPEG 只供分享工具抓取。一般瀏覽器開啟頁面時使用原有的地球 WebP。

## 效能與本機驗收

互動版在載入程式前就能取得地球圖、介紹和語言連結。停用 JavaScript 時，備援頁也提供閱讀版入口。原本標籤元件直接引用 3D 引擎中的方框計算函式，使原定的動態載入失效。將函式移至共用排版模組後，瀏覽器可以先檢查 WebGL 支援，再載入引擎。

| 英文互動首頁的建置結果 | 拆分前 | 拆分後 |
| --- | ---: | ---: |
| HTML 宣告的 JavaScript modulepreload 檔案數 | 50 | 42 |
| 預載檔案大小總和 | 2,944,147 bytes | 1,953,450 bytes |
| 各檔案分別以 gzip 壓縮後的大小總和 | 約 987 kB | 約 677 kB |

以上只計算 HTML 明列的模組。使用 3D 功能仍需下載引擎和模型。引擎的延後載入檔約 976 kB，gzip 約 307 kB，超過 Vite 的 900 kB 提醒值。閱讀版完全沒有 modulepreload 和 canvas，既有的 Umami 分析腳本獨立載入，停用後仍能閱讀。網站保留完整無腳本備援，因此互動版 HTML 仍包含長篇文字，建議正式站確認 HTML 有啟用傳輸壓縮。

第二輪以 Chrome 模擬 375 × 812 手機，使用全新瀏覽器環境，從本機以 gzip 傳送 HTML、CSS、JavaScript、JSON 與 SVG，阻擋外部請求。地球顯示後再等 5.5 秒，將導覽開始前的頁面與資源 `encodedBodySize` 加總。繁中首頁由 3,615,487 bytes 降到 1,992,265 bytes，減少約 45%。這是單次實驗室傳輸量，不含 HTTP 標頭。使用者網速、硬體和快取都會影響實際體驗。

主要差別來自延後下載下一幕的十個模型和貼圖，並在進入導覽後才建立字幕。繁中與日文歡迎視窗沿用按鈕的黑體，使字幕所需的襯線字型也能稍後下載。實測點選開始後會載入模型及字型。慢速連線若立刻跳到下一幕，可能需要等待。

- 靜態輸出已檢查四種語言的八份 HTML、兩種主機路徑設定、八張圖片、robots 與 sitemap。子路徑測試使用 `https://example.org/HowWeConnect`，在本機掛載於 `/HowWeConnect/`，用 Chrome 載入八頁、驗證圖片路徑、從英文切換日文再前往閱讀版。測試結束後已重新產生正式網址的建置。
- [瀏覽器測試](../tests/e2e/seo.spec.ts) 在停用 JavaScript 下解析頁首、語言連結、結構化資料、圖片格式與尺寸、目錄、來源和手機頁寬。另以啟用腳本的頁面切換語言，確認分享資料同步更新且排除追蹤參數。
- Lighthouse 13.9.0 在本機 HTTP 伺服器上以行動裝置設定執行 SEO 類別，阻擋分析腳本。第一輪閱讀版因三個網址型連結得到 92 分，調整引用後，四種語言的互動版及閱讀版共八頁都得到 **100/100**。這項稽核只涵蓋[可自動檢查的項目](https://developer.chrome.com/docs/lighthouse/overview)，無法代表正式站 DNS、外部網站連結、搜尋排名或實際訪客體驗。

## 發布後如何驗收

1. 在正式網域對八個網址做 GET，檢查狀態碼、canonical、HTML 語言、卡片網址和圖片的 `Content-Type`。測試不存在的路徑應回傳 404。確認舊網址及 HTTP 版會保留語言與路徑並導向 HTTPS。
2. 在 [Google Search Console](https://search.google.com/search-console/) 驗證網域所有權，提交 `https://howweconnect.yorukot.me/sitemap.xml`。用網址審查各測一個互動版與閱讀版，檢查能否抓取、算繪結果及 Google 選定的正規網址。再檢查其他語言。[Google Search Console 入門](https://developers.google.com/search/docs/monitor-debug/search-console-start)
3. 用 [Schema.org Validator](https://validator.schema.org/) 檢查語意，用 [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) 和 [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) 檢查公開網址抓取與快取。在 LINE、Discord 及 X 的預覽畫面抽查中文和英文，確認標題、裁切和替代文字。圖有更新但仍顯示舊圖時，優先要求重新抓取。
4. 以發布後首個完整 28 天為基準，按語言、互動版與閱讀版拆分曝光、點擊、點閱率、平均排名及已建立索引頁數。把品牌詞和非品牌詞分開。若某一章持續有查詢曝光，再依真實查詢補寫該章的解說，避免大量建立僅替換關鍵字的頁面。
5. 比較行動與桌機的第 75 百分位使用者體驗。目標為 LCP 不超過 2.5 秒、INP 不超過 200 毫秒、CLS 不超過 0.1。資料量不足時先用 PageSpeed Insights 做實驗室診斷，待有足夠實際樣本再判定是否達標。[Google 核心網頁指標](https://developers.google.com/search/docs/appearance/core-web-vitals)和 [Web Vitals 量測說明](https://web.dev/articles/vitals)
