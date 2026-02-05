# Ask Gemini

RaycastからGoogle Geminiに直接質問を送信できる拡張機能です。

## 概要

Ask Geminiは、Raycastのコマンドパレットから質問を入力するだけで、Arcブラウザを自動で開き、Google Geminiに質問を送信する拡張機能です。わざわざブラウザを開いて質問を入力する手間を省き、シームレスにAIアシスタントを利用できます。

## 機能

- **クイックアクセス**: Raycastから素早くGeminiに質問を送信
- **自動化**: Arcブラウザを自動で開き、質問の入力と送信を実行
- **簡単操作**: テキストエリアに質問を入力して送信するだけ

## 使い方

1. Raycastを起動（通常は `⌘ + Space`）
2. `Gemini Chat` コマンドを検索して選択
3. 質問を入力
4. `⌘ + Enter` で送信

自動的にArcブラウザが開き、Geminiのチャット画面で質問が送信されます。

## 必要な環境

- **macOS**: AppleScriptを使用するため、macOSのみ対応
- **Arcブラウザ**: 自動化にArcブラウザを使用します
- **Raycast**: v1.103.6以降

## インストール

```bash
# 開発モードで起動
npm run dev

# ビルド
npm run build
```

## 技術仕様

- **フレームワーク**: Raycast API v1.103.6
- **言語**: TypeScript
- **自動化**: AppleScript + JavaScript injection
- **ブラウザ**: Arc Browser

## 仕組み

1. Raycastのフォームから質問を受け取る
2. AppleScriptでArcブラウザを起動し、Geminiのページを開く
3. JavaScriptインジェクションで入力欄に質問を挿入
4. 送信ボタンを自動クリックして質問を送信

## ライセンス

MIT