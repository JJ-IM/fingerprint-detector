export function SiteFooter() {
  return (
    <footer className="mt-20 border-t">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-muted-foreground sm:px-6 md:grid-cols-[1fr_auto]">
        <p className="max-w-[65ch]">
          지문 값은 이 브라우저 안에서 계산하며 서버로 보내지 않습니다. IP 조회는
          서버가 ProxyCheck.io와 ip-api.com에 물어 처리하고, 조회 기록이 서버에
          남습니다. 지도는 OpenStreetMap에서 불러옵니다.
        </p>
        <ul className="flex gap-6">
          <li>
            <a className="underline underline-offset-4 hover:text-foreground" href="mailto:admin@colio.net">
              admin@colio.net
            </a>
          </li>
          <li>
            <a
              className="underline underline-offset-4 hover:text-foreground"
              href="https://github.com/JJ-IM/fingerprint-detector"
            >
              GitHub
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
