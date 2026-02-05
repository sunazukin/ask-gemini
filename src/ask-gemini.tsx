import { Form, ActionPanel, Action, showToast, Toast } from "@raycast/api";
import { execSync } from "child_process";
import { writeFileSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

// 設定値の定数定義
const CONFIG = {
  // ページ読み込み待機時間（秒）
  PAGE_LOAD_DELAY: 2,
  // 入力欄を探す最大試行回数
  MAX_INPUT_ATTEMPTS: 25,
  // 送信ボタンを探す最大試行回数
  MAX_BUTTON_ATTEMPTS: 12,
  // 入力欄検索のリトライ間隔（ミリ秒）
  INPUT_RETRY_INTERVAL: 200,
  // 送信ボタン検索のリトライ間隔（ミリ秒）
  BUTTON_RETRY_INTERVAL: 150,
  // GeminiのURL
  GEMINI_URL: "https://gemini.google.com/app",
} as const;

/**
 * エラーオブジェクトから安全にエラーメッセージを取得する
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "不明なエラーが発生しました";
}

export default function Command() {
  async function handleSubmit(values: { question: string }) {
    // 入力バリデーション
    if (!values.question.trim()) {
      await showToast({
        style: Toast.Style.Failure,
        title: "エラー",
        message: "質問を入力してください",
      });
      return;
    }

    try {
      await showToast({
        style: Toast.Style.Animated,
        title: "Geminiを開いています...",
      });

      // 質問をエスケープ（AppleScriptとJavaScript文字列の両方に対応）
      const escapedQuestion = values.question
        .replace(/\\/g, "\\\\") // バックスラッシュをエスケープ
        .replace(/"/g, '\\"') // ダブルクォートをエスケープ
        .replace(/\n/g, "\\n") // 改行をエスケープ
        .replace(/\r/g, "\\r"); // キャリッジリターンをエスケープ

      // AppleScriptでArcブラウザを制御し、JavaScriptインジェクションでGeminiに質問を送信
      const script = `
        tell application "Arc"
          activate
          if (count of windows) = 0 then
            make new window
          end if
          tell front window
            set newTab to make new tab with properties {URL:"${CONFIG.GEMINI_URL}"}
          end tell
          delay ${CONFIG.PAGE_LOAD_DELAY}
          tell active tab of front window
            execute javascript "
              (async function() {
                const question = \\"${escapedQuestion}\\";
                const maxAttempts = ${CONFIG.MAX_INPUT_ATTEMPTS};
                const retryInterval = ${CONFIG.INPUT_RETRY_INTERVAL};
                const maxButtonAttempts = ${CONFIG.MAX_BUTTON_ATTEMPTS};
                const buttonRetryInterval = ${CONFIG.BUTTON_RETRY_INTERVAL};

                // ユーティリティ関数: 指定時間待機
                const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

                // ユーティリティ関数: 入力欄を探す
                const findTextbox = () => {
                  return document.querySelector(\\"div[contenteditable='true']\\") ||
                         document.querySelector(\\"[role='textbox']\\") ||
                         document.querySelector(\\"rich-textarea\\") ||
                         document.querySelector(\\"textarea\\");
                };

                // ユーティリティ関数: 送信ボタンを探す
                const findSendButton = () => {
                  return Array.from(document.querySelectorAll('button')).find(btn => {
                    const text = (btn.textContent || '').trim();
                    return text === 'プロンプトを送信' || text === 'Send prompt';
                  });
                };

                // ステップ1: 入力欄が見つかるまでリトライ
                let textbox = null;
                for (let i = 0; i < maxAttempts; i++) {
                  textbox = findTextbox();
                  if (textbox) break;
                  await sleep(retryInterval);
                }

                if (!textbox) {
                  console.error('入力欄が見つかりませんでした');
                  return;
                }

                // ステップ2: テキストを入力
                textbox.focus();

                if (textbox.tagName === 'TEXTAREA') {
                  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
                  nativeInputValueSetter.call(textbox, question);
                  const inputEvent = new Event('input', { bubbles: true });
                  textbox.dispatchEvent(inputEvent);
                } else {
                  // contenteditable要素の場合
                  textbox.textContent = question;
                  const inputEvent = new InputEvent('input', {
                    bubbles: true,
                    cancelable: true,
                    inputType: 'insertText',
                    data: question
                  });
                  textbox.dispatchEvent(inputEvent);
                }

                // ステップ3: 送信ボタンが見つかるまでリトライ
                let sendButton = null;
                for (let i = 0; i < maxButtonAttempts; i++) {
                  sendButton = findSendButton();
                  if (sendButton && !sendButton.disabled) break;
                  await sleep(buttonRetryInterval);
                }

                // ステップ4: 送信
                if (sendButton && !sendButton.disabled) {
                  sendButton.click();
                } else {
                  // 送信ボタンが見つからない場合は、Enterキーイベントで送信を試みる
                  textbox.focus();
                  const enterEvent = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true
                  });
                  textbox.dispatchEvent(enterEvent);
                }
              })();
            "
          end tell
        end tell
      `;

      // AppleScriptを一時ファイルに保存して実行（コマンドインジェクション対策）
      const tmpFile = join(tmpdir(), `gemini-${Date.now()}.scpt`);
      try {
        writeFileSync(tmpFile, script, "utf8");
        try {
          execSync(`osascript "${tmpFile}"`);
        } catch (error) {
          throw new Error(`AppleScriptの実行に失敗しました: ${getErrorMessage(error)}`);
        }
      } finally {
        // 一時ファイルを削除（エラーが発生しても必ず実行）
        try {
          unlinkSync(tmpFile);
        } catch (deleteError) {
          // 一時ファイルの削除失敗は処理を中断しない
          console.warn(`一時ファイルの削除に失敗しました: ${tmpFile}`, getErrorMessage(deleteError));
        }
      }

      // 成功通知を表示
      await showToast({
        style: Toast.Style.Success,
        title: "Geminiで質問を送信しました",
        message: "ブラウザで回答を確認できます",
      });
    } catch (error: unknown) {
      // エラーを安全に処理
      await showToast({
        style: Toast.Style.Failure,
        title: "エラーが発生しました",
        message: getErrorMessage(error),
      });
    }
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Geminiで質問する" onSubmit={handleSubmit} />
        </ActionPanel>
      }
    >
      <Form.TextArea id="question" title="質問" placeholder="Geminiに質問したい内容を入力してください..." />
    </Form>
  );
}
