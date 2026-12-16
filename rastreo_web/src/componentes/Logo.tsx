/** Logo de TechLed. Va siempre sobre negro: la mitad de sus piezas son blancas. */
export function Logo() {
  return (
    <svg className="logo" viewBox="113 46 1322 302" role="img" aria-label="TechLed">
      <g fill="#fff">
        <circle cx="165" cy="197" r="51.5" />
        <circle cx="362" cy="197" r="51.5" />
        <path d="M507 120H640L632 158H588L564 275H519L543 158H498Z" />
        <path d="M651 120H775L767 158H688L683 180H755L748 214H676L671 238H752L745 275H619Z" />
        <path d="M922 148L886 175C879 162 868 155 853 155C826 155 808 179 808 206C808 227 821 239 841 239C855 239 867 232 878 219L904 242C887 266 861 279 830 279C790 279 764 252 764 213C764 157 807 115 862 115C890 115 912 127 922 148Z" />
        <path d="M936 120H981L969 178H1013L1005 217H961L950 275H906Z" />
      </g>
      <g fill="var(--menta)">
        <circle cx="264" cy="98" r="51.5" />
        <circle cx="264" cy="296" r="51.5" />
        <path d="M1034 120H1079L1055 237H1130L1122 275H1003Z" />
        <path d="M1161 120H1285L1277 158H1198L1193 180H1267L1260 214H1186L1181 238H1263L1256 275H1130Z" />
        <path d="M1298 120H1362C1407 120 1434 144 1434 181C1432 231 1389 275 1337 275H1266L1274 238H1336C1366 238 1388 217 1388 188C1388 169 1376 158 1355 158H1290Z" />
      </g>
    </svg>
  )
}
