# AiCommitMate 公開チェックリスト（.vsixには含まれません）

- [x] Publisher ID：`tabulane`、サポートメール：`tabulane.support@gmail.com`
- [x] Gumroad商品「AiCommitMate Pro」を作成しLicense keyを有効化（価格 $29、Publish済み）
      https://tabulane.gumroad.com/l/aicommitmate-pro
- [x] 商品URLを `aicommitmate.purchaseUrl`、product_id を `aicommitmate.gumroadProductId` のdefaultに設定済み
- [x] PayPal Connect は接続していない
- [x] `npm test` / `npm run package` 成功を確認
- [x] GitHubリポジトリ tabulane/aicommitmate を作成しpush
- [x] GitHub Actions CI 成功
- [x] GitHub Release v1.0.0 公開（VSIX添付）
- [x] Marketplace Trusted Publishing ポリシーを追加（tabulane / aicommitmate / publish.yml）
- [ ] publish ワークフローを実行し公開
      （2026-12-27時点で「12時間あたりの拡張機能作成上限」に達し保留中。
        時間をおいて `gh workflow run publish.yml --repo tabulane/aicommitmate` で再実行）
