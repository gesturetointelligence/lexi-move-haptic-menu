export default function ThemeScript() {
  const themeScript = `(function(){var m='system';try{m=localStorage.getItem('theme-mode')||'system'}catch(e){}var mq=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');function a(t){document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t}a(m==='system'?(mq&&mq.matches?'dark':'light'):m);if(m==='system'&&mq&&mq.addEventListener){mq.addEventListener('change',function(e){a(e.matches?'dark':'light')})}})();`;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
}
