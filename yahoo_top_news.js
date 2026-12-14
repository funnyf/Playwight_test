// PlaywrightからChromiumを操作するための機能を読み込みます。
// `require`はNode.jsで外部モジュールを読み込む書き方です。
const { chromium } = require("playwright");

// Yahoo! JAPANのトップページのURLです。あとでpage.goto()に渡します。
const YAHOO_TOP_URL = "https://www.yahoo.co.jp/";

// asyncを付けた関数では、ブラウザーの読み込みなど時間のかかる処理を
// awaitで待つことができます。
async function main() {
  // Chromiumブラウザーを起動します。
  // headless: false にすると画面が表示され、操作の様子を確認できます。
  // 画面を表示せずに実行したい場合は true に変更してください。
  const browser = await chromium.launch({ headless: false });

  try {
    // ブラウザー内に新しいタブ（ページ）を作ります。
    const page = await browser.newPage();

    // 指定したURLを開きます。
    // domcontentloaded はHTMLの読み込み完了を待つ指定です。
    // timeoutは最大待ち時間（ミリ秒）。ここでは30秒です。
    await page.goto(YAHOO_TOP_URL, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });

    // ニュース記事へのリンクがページに現れるまで待ちます。
    // 'a'はリンク要素、[href*="..."]はhref属性に文字列を含む要素を表す
    // CSSセレクターです。見つからない場合は15秒後にエラーになります。
    await page.waitForSelector('a[href*="news.yahoo.co.jp"]', {
      timeout: 15_000,
    });

    // locator()でニュース記事へのリンクを指定します。
    // evaluateAll()は、該当するすべての要素を対象に処理を実行します。
    // 渡した関数の中ではページ上のDOM（HTML要素）を読み取れます。
    const news = await page.locator('a[href*="news.yahoo.co.jp"]').evaluateAll(
      (anchors) => {
        // 同じ記事リンクが何度も表示される場合に、URLの重複を防ぎます。
        const seen = new Set();

        return anchors
          .map((anchor) => ({
            // innerTextを見出しとして使います。
            // 表示文字が空なら、代わりにアクセシビリティ用のaria-labelを使います。
            // 連続した空白や改行は1つの空白にまとめ、前後の空白を取り除きます。
            title: (anchor.innerText || anchor.getAttribute("aria-label") || "")
              .replace(/\s+/g, " ")
              .trim(),
            // hrefからリンク先の完全なURLを取得します。
            url: anchor.href,
          }))
          .filter(({ title, url }) => {
            // 見出しが空のリンクと、すでに取得したURLは除外します。
            if (!title || seen.has(url)) {
              return false;
            }

            // このURLを取得済みとして記録し、結果に含めます。
            seen.add(url);
            return true;
          });
      },
    );

    // 取得結果が空なら、取得できなかったことを明示するエラーにします。
    if (news.length === 0) {
      throw new Error("Yahoo! JAPANトップページからニュースを取得できませんでした。");
    }

    // オブジェクトの配列を、読みやすく整形したJSONとして表示します。
    console.log(JSON.stringify(news, null, 2));
  } finally {
    // 成功時もエラー時も、起動したブラウザーを必ず終了します。
    await browser.close();
  }
}

// main()内で発生したエラーを受け取り、メッセージを表示します。
// process.exitCodeを1にすると、スクリプトが失敗したことをOSに伝えられます。
main().catch((error) => {
  console.error("ニュースの取得に失敗しました:", error);
  process.exitCode = 1;
});
