import type { Metadata } from "next";
import { Heading } from "@/app/components/shared/Card";
import { PageShell } from "@/app/components/shared/PageShell";
import { ProseSection } from "@/app/components/shared/ProseSection";
import { getPrivacyPolicyDisplayDate } from "@/app/lib/constants/privacy-policy";
import { baseOpenGraph } from "@/app/lib/metadata";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "プライバシーポリシー | KOKKAI DOC",
  description: "KOKKAI DOCにおける個人情報の取得・利用・管理方法について。募金時の情報保護、第三者提供、安全管理措置などを明記しています。",
  alternates: { canonical: "/privacy" },
  openGraph: {
    ...baseOpenGraph,
    title: "プライバシーポリシー | KOKKAI DOC",
    description: "KOKKAI DOCにおける個人情報の取得・利用・管理方法について。募金時の情報保護、第三者提供、安全管理措置などを明記しています。",
    url: "/privacy",
  },
};

const LINK = "rounded-sm text-link underline underline-offset-2 hover:text-on-primary-soft";

export default function PrivacyPolicyPage() {
  return (
    <PageShell>
      <Heading level={1}>プライバシーポリシー</Heading>

      <div className="mt-8 grid gap-12 sm:mt-12">
        <ProseSection title="第1条（事業主）">
          <p>
            本サービスは、<span className="font-semibold text-ink-strong">加藤 賢</span>（以下「事業主」）が運営します。
            連絡先は{" "}
            <a className={LINK} href="mailto:kokkai.doc@gmail.com">
              kokkai.doc@gmail.com
            </a>{" "}
            です。住所：ご請求に応じて遅滞なく通知します。
          </p>
        </ProseSection>

        <ProseSection title="第2条（定義）">
          <p>
            「個人情報」とは、個人情報の保護に関する法律（以下「APPI」）第2条第1項に定める情報をいいます。
          </p>
        </ProseSection>

        <ProseSection title="第3条（取得する情報と方法）">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <span className="font-semibold text-ink-strong">募金（Stripe決済）時</span>：
              <br />
              任意の氏名・メールアドレス、必須の決済金額・決済日時。カード番号等は Stripe が PCI-DSS 準拠で管理し、事業主側には保存されません。
            </li>
            <li>
              <span className="font-semibold text-ink-strong">サイト閲覧時</span>：IPアドレス、ブラウザ・端末情報、アクセス日時、閲覧ページ、参照元等のサーバログおよび利用状況に関する情報（後記「外部送信について」参照）。
              <br />
              <span className="text-ink-muted">
                本サービスは広告・トラッキング目的の Cookie を使用しません。
              </span>
            </li>
            <li>
              <span className="font-semibold text-ink-strong">募金時に表示を希望された場合</span>：表示名（および任意で所属・肩書）
            </li>
          </ol>
        </ProseSection>

        <ProseSection title="第4条（利用目的）">
          <ul className="list-disc space-y-1 pl-5">
            <li>本サービスの提供・運営・品質向上</li>
            <li>募金決済の処理、領収書発行、問い合わせ対応</li>
            <li>不正利用防止・セキュリティ確保・法令遵守</li>
            <li>アクセス状況の統計的な分析による本サービスの改善（募金の開始・完了、画面操作、選択した議員の識別子の計測を含みます）</li>
            <li>募金時に表示を希望した方の表示名等を、寄付者一覧として本サイト上で公開すること（後記「寄付者一覧の公開」参照）</li>
          </ul>
        </ProseSection>

        <ProseSection title="第5条（第三者提供）">
          <p>以下の場合を除き、個人情報を第三者に提供しません。</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>ご本人の同意がある場合</li>
            <li>業務委託先（Stripe Payments Canada, Ltd. および Stripe, LLC 等の Stripe グループ会社、Vercel Inc. 等）に、委託目的の範囲内で提供する場合</li>
            <li>法令に基づき開示が必要な場合</li>
          </ol>
        </ProseSection>

        <ProseSection title="第6条（外国にある第三者への提供・外的環境の把握）">
          <ol className="list-decimal space-y-3 pl-5">
            <li>
              事業主は、以下の事業者に業務を委託しており、個人情報はアメリカ合衆国およびカナダで取り扱われます。
              <ul className="mt-2 list-disc space-y-1 pl-5 text-body-md">
                <li>Stripe Payments Canada, Ltd.（カナダ）および Stripe, LLC（米国）：募金の決済処理。決済情報はカナダ国外（米国等）でも移転・処理・保管され、各国の法令に基づき開示される場合があります。</li>
                <li>Vercel Inc.（米国）：ウェブサイトのホスティング、サーバログ、アクセス解析（Vercel Web Analytics）</li>
                <li>Amazon Web Services, Inc.（米国）：会議録等のデータの保管および配信</li>
                <li>Google LLC（米国）：お問い合わせメールの受信・保管</li>
              </ul>
            </li>
            <li>
              アメリカ合衆国には、日本の個人情報保護法に相当する包括的な連邦法はなく、州法等により保護が図られています。カナダには、民間事業者の個人情報の取扱いを定める連邦法（個人情報保護及び電子文書法（PIPEDA））があります。個人情報保護委員会が公表している外国の制度に関する情報もご参照ください。
            </li>
            <li>
              事業主は、委託先との契約や委託先のデータ保護方針等により、個人情報保護法の趣旨に沿った措置が継続的に講じられる体制を確保します。当該措置に関する情報は、ご請求に応じて提供します（窓口：
              <a className={LINK} href="mailto:kokkai.doc@gmail.com">
                kokkai.doc@gmail.com
              </a>
              ）。
            </li>
          </ol>
        </ProseSection>

        <ProseSection title="第7条（安全管理措置）">
          <ul className="list-disc space-y-1 pl-5">
            <li>TLS による通信暗号化</li>
            <li>アクセス権限管理・二要素認証</li>
          </ul>
        </ProseSection>

        <ProseSection title="第8条（開示・訂正・利用停止等の請求）">
          <p>
            本人確認のうえ合理的な期間・方法で対応します。窓口：{" "}
            <a className={LINK} href="mailto:kokkai.doc@gmail.com">
              kokkai.doc@gmail.com
            </a>
          </p>
        </ProseSection>

        <ProseSection title="第9条（変更）">
          <p>本ポリシーを改定する際は、改定後の内容と施行日を本サイトで告知します。</p>
        </ProseSection>

        <div id="gaibusoushin">
          <ProseSection title="第10条（外部送信について）">
            <p className="mb-4">本サイトでは、利用者の端末から以下の情報が外部に送信されます。</p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-body-sm">
              <thead>
                <tr className="border-b border-line-subtle bg-surface-raised">
                  <th className="p-2 text-left font-semibold text-ink-strong">送信先</th>
                  <th className="p-2 text-left font-semibold text-ink-strong">送信される情報</th>
                  <th className="p-2 text-left font-semibold text-ink-strong">利用目的</th>
                  <th className="p-2 text-left font-semibold text-ink-strong">該当ページ</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line-subtle">
                  <td className="p-2">Vercel Inc.（Vercel Web Analytics）</td>
                  <td className="p-2">
                    閲覧ページのURL、参照元、ブラウザ・OS・端末の種類、国・地域、操作イベント（募金画面の表示、決済開始・完了、画面遷移、チュートリアル操作、選択した議員の識別子等）。決済開始イベントには支援の種別・金額・口数を含みます。
                  </td>
                  <td className="p-2">アクセス状況の統計的分析とサービス改善</td>
                  <td className="p-2">全ページ</td>
                </tr>
                <tr className="border-b border-line-subtle">
                  <td className="p-2">Stripe Payments Canada, Ltd. / Stripe, LLC（募金時のみ。決済画面は Stripe ドメインに遷移します）</td>
                  <td className="p-2">決済に必要な情報（氏名・メールアドレス（任意）、支払い方法に関する情報、端末・ブラウザ情報、IPアドレス）</td>
                  <td className="p-2">決済処理および不正利用の防止</td>
                  <td className="p-2">募金の決済時</td>
                </tr>
                <tr className="border-b border-line-subtle">
                  <td className="p-2">Google LLC（YouTube 埋め込み）</td>
                  <td className="p-2">視聴に伴う端末・ブラウザ情報、IPアドレス、Cookie 等（各社の設定によります）</td>
                  <td className="p-2">紹介動画の再生</td>
                  <td className="p-2">/about</td>
                </tr>
                <tr className="border-b border-line-subtle">
                  <td className="p-2">株式会社レッジ（ledge.ai記事埋め込み）</td>
                  <td className="p-2">同上（埋め込み先サイトの取扱いに従います）</td>
                  <td className="p-2">紹介記事の表示</td>
                  <td className="p-2">/about</td>
                </tr>
                <tr className="border-b border-line-subtle">
                  <td className="p-2">株式会社テクノコア（techno-edge.net記事埋め込み）</td>
                  <td className="p-2">同上（埋め込み先サイトの取扱いに従います）</td>
                  <td className="p-2">紹介記事の表示</td>
                  <td className="p-2">/about</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4">
            各送信先における情報の取扱いは、各社のプライバシーポリシー（
            <a className={LINK} href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">
              Vercel
            </a>
            、
            <a className={LINK} href="https://stripe.com/privacy" target="_blank" rel="noreferrer">
              Stripe
            </a>
            、
            <a className={LINK} href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
              Google
            </a>
            、
            <a className={LINK} href="https://ledge.ai/privacy-policy" target="_blank" rel="noreferrer">
              株式会社レッジ
            </a>
            、
            <a className={LINK} href="https://www.techno-edge.net/pages/privacy.html" target="_blank" rel="noreferrer">
              株式会社テクノコア
            </a>
            ）をご確認ください。
          </p>
          </ProseSection>
        </div>

        <div id="donors-publication">
          <ProseSection title="第11条（寄付者一覧の公開）">
          <ol className="list-decimal space-y-3 pl-5">
            <li>
              募金時に「寄付者一覧に表示名を掲載することに同意します」に同意した方に限り、ご本人が入力した表示名（および任意で所属・肩書）を、支援への感謝を表す目的で本サイト上に公開します。寄付金額、メールアドレス、決済情報は公開しません。
            </li>
            <li>
              同意はいつでも撤回できます。
              <a className={LINK} href="mailto:kokkai.doc@gmail.com">
                kokkai.doc@gmail.com
              </a>{" "}
              までご連絡いただければ、速やかに掲載を取り消します。
            </li>
            <li>公開された情報は第三者が閲覧・複製できる状態になります。</li>
          </ol>
          <p className="mt-4 text-body-sm text-ink-muted">本改定以前に掲載していた表示は、公開を停止しました。</p>
          </ProseSection>
        </div>

        <p className="text-caption text-ink-muted">付則　2025年6月6日施行／{getPrivacyPolicyDisplayDate()}</p>
      </div>
    </PageShell>
  );
}


