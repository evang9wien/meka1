<script lang="ts">
  import { onMount } from 'svelte';
  import { getAuth, signOut } from 'firebase/auth';
  import { initAuth, currentUser, userRoles, userProfile, authReady } from './stores/authStore.ts';
  import { initAppCheck } from './firebase/firebase.ts';
  import LoginFire from './auth/LoginFire.svelte';

  let open = $state(false);
  let openUpward = $state(false);
  let buttonEl: HTMLButtonElement = $state()!;
  let popupEl: HTMLDivElement = $state()!;

  onMount(() => {
    initAuth();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (open && buttonEl && popupEl && !buttonEl.contains(target) && !popupEl.contains(target)) {
        open = false;
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  });

  const toggle = () => {
    if (!open && buttonEl) {
      const rect = buttonEl.getBoundingClientRect();
      // Open upward when button is in the lower half of the viewport
      openUpward = rect.bottom > window.innerHeight / 2;
    }
    open = !open;
  };

  const logout = async () => {
    const app = initAppCheck();
    const auth = getAuth(app);
    await signOut(auth);
    open = false;
    window.location.reload();
  };

  // Rollen-Label aus bekannten IDs
  const ROLE_LABELS: Record<string, string> = {
    admin:             'Admin',
    combo:             'Combo',
    comboedit:         'Combo Edit',
    comboadmin:        'Combo Admin',
    terminadmin:       'Termin Admin',
    combolist:         'Liederliste',
    liederedit:        'Lieder Edit',
    liederauswahledit: 'Liederauswahl Edit',
    predigtedit:       'Predigt Edit',
    kirchenservice:    'Kirchenservice',
  };
  const roleLabel = (id: string): string => ROLE_LABELS[id] ?? id;

  const displayName = $derived($userProfile
    ? ([($userProfile.VName ?? ''), ($userProfile.FName ?? '')].filter(Boolean).join(' ') || $userProfile.email || $currentUser?.email || '')
    : ($currentUser?.email ?? ''));

  const gravatarUrl = (email: string | null | undefined): string | null => {
    if (!email) return null;
    // MD5 via SubtleCrypto (async) ist zu aufwändig – wir nutzen eine kleine sync-Implementierung
    const hash = md5(email.trim().toLowerCase());
    return `https://www.gravatar.com/avatar/${hash}?s=80&d=404`;
  };

  // Minimale sync MD5-Implementierung (kein externesPackage nötig)
  function md5(str: string): string {
    function safeAdd(x: number, y: number): number { const lsw = (x & 0xffff) + (y & 0xffff); return (((x >> 16) + (y >> 16) + (lsw >> 16)) << 16) | (lsw & 0xffff); }
    function bitRotateLeft(num: number, cnt: number): number { return (num << cnt) | (num >>> (32 - cnt)); }
    function md5cmn(q: number, a: number, b: number, x: number, s: number, t: number): number { return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b); }
    function md5ff(a: number,b: number,c: number,d: number,x: number,s: number,t: number){return md5cmn((b&c)|((~b)&d),a,b,x,s,t);}
    function md5gg(a: number,b: number,c: number,d: number,x: number,s: number,t: number){return md5cmn((b&d)|(c&(~d)),a,b,x,s,t);}
    function md5hh(a: number,b: number,c: number,d: number,x: number,s: number,t: number){return md5cmn(b^c^d,a,b,x,s,t);}
    function md5ii(a: number,b: number,c: number,d: number,x: number,s: number,t: number){return md5cmn(c^(b|(~d)),a,b,x,s,t);}
    function utf8Encode(s: string): string { return decodeURIComponent(encodeURIComponent(s).replace(/%../g, (m) => String.fromCharCode(parseInt(m.slice(1), 16)))); }
    function str2binl(str: string): number[] {
      const bin: number[] = []; for (let i=0;i<str.length*8;i+=8) bin[i>>5]|=(str.charCodeAt(i/8)&0xff)<<(i%32); return bin;
    }
    function binl2hex(binarray: number[]): string {
      const hex='0123456789abcdef'; let str='';
      for(let i=0;i<binarray.length*4;i++) str+=hex[(binarray[i>>2]>>((i%4)*8+4))&0xf]+hex[(binarray[i>>2]>>((i%4)*8))&0xf];
      return str;
    }
    function binlMD5(x: number[], len: number): number[] {
      x[len>>5]|=0x80<<(len%32); x[(((len+64)>>>9)<<4)+14]=len;
      let a=1732584193,b=-271733879,c=-1732584194,d=271733878;
      for(let i=0;i<x.length;i+=16){
        const [oa,ob,oc,od]=[a,b,c,d];
        a=md5ff(a,b,c,d,x[i],7,-680876936);d=md5ff(d,a,b,c,x[i+1],12,-389564586);c=md5ff(c,d,a,b,x[i+2],17,606105819);b=md5ff(b,c,d,a,x[i+3],22,-1044525330);
        a=md5ff(a,b,c,d,x[i+4],7,-176418897);d=md5ff(d,a,b,c,x[i+5],12,1200080426);c=md5ff(c,d,a,b,x[i+6],17,-1473231341);b=md5ff(b,c,d,a,x[i+7],22,-45705983);
        a=md5ff(a,b,c,d,x[i+8],7,1770035416);d=md5ff(d,a,b,c,x[i+9],12,-1958414417);c=md5ff(c,d,a,b,x[i+10],17,-42063);b=md5ff(b,c,d,a,x[i+11],22,-1990404162);
        a=md5ff(a,b,c,d,x[i+12],7,1804603682);d=md5ff(d,a,b,c,x[i+13],12,-40341101);c=md5ff(c,d,a,b,x[i+14],17,-1502002290);b=md5ff(b,c,d,a,x[i+15],22,1236535329);
        a=md5gg(a,b,c,d,x[i+1],5,-165796510);d=md5gg(d,a,b,c,x[i+6],9,-1069501632);c=md5gg(c,d,a,b,x[i+11],14,643717713);b=md5gg(b,c,d,a,x[i],20,-373897302);
        a=md5gg(a,b,c,d,x[i+5],5,-701558691);d=md5gg(d,a,b,c,x[i+10],9,38016083);c=md5gg(c,d,a,b,x[i+15],14,-660478335);b=md5gg(b,c,d,a,x[i+4],20,-405537848);
        a=md5gg(a,b,c,d,x[i+9],5,568446438);d=md5gg(d,a,b,c,x[i+14],9,-1019803690);c=md5gg(c,d,a,b,x[i+3],14,-187363961);b=md5gg(b,c,d,a,x[i+8],20,1163531501);
        a=md5gg(a,b,c,d,x[i+13],5,-1444681467);d=md5gg(d,a,b,c,x[i+2],9,-51403784);c=md5gg(c,d,a,b,x[i+7],14,1735328473);b=md5gg(b,c,d,a,x[i+12],20,-1926607734);
        a=md5hh(a,b,c,d,x[i+5],4,-378558);d=md5hh(d,a,b,c,x[i+8],11,-2022574463);c=md5hh(c,d,a,b,x[i+11],16,1839030562);b=md5hh(b,c,d,a,x[i+14],23,-35309556);
        a=md5hh(a,b,c,d,x[i+1],4,-1530992060);d=md5hh(d,a,b,c,x[i+4],11,1272893353);c=md5hh(c,d,a,b,x[i+7],16,-155497632);b=md5hh(b,c,d,a,x[i+10],23,-1094730640);
        a=md5hh(a,b,c,d,x[i+13],4,681279174);d=md5hh(d,a,b,c,x[i],11,-358537222);c=md5hh(c,d,a,b,x[i+3],16,-722521979);b=md5hh(b,c,d,a,x[i+6],23,76029189);
        a=md5hh(a,b,c,d,x[i+9],4,-640364487);d=md5hh(d,a,b,c,x[i+12],11,-421815835);c=md5hh(c,d,a,b,x[i+15],16,530742520);b=md5hh(b,c,d,a,x[i+2],23,-995338651);
        a=md5ii(a,b,c,d,x[i],6,-198630844);d=md5ii(d,a,b,c,x[i+7],10,1126891415);c=md5ii(c,d,a,b,x[i+14],15,-1416354905);b=md5ii(b,c,d,a,x[i+5],21,-57434055);
        a=md5ii(a,b,c,d,x[i+12],6,1700485571);d=md5ii(d,a,b,c,x[i+3],10,-1894986606);c=md5ii(c,d,a,b,x[i+10],15,-1051523);b=md5ii(b,c,d,a,x[i+1],21,-2054922799);
        a=md5ii(a,b,c,d,x[i+8],6,1873313359);d=md5ii(d,a,b,c,x[i+15],10,-30611744);c=md5ii(c,d,a,b,x[i+6],15,-1560198380);b=md5ii(b,c,d,a,x[i+13],21,1309151649);
        a=md5ii(a,b,c,d,x[i+4],6,-145523070);d=md5ii(d,a,b,c,x[i+11],10,-1120210379);c=md5ii(c,d,a,b,x[i+2],15,718787259);b=md5ii(b,c,d,a,x[i+9],21,-343485551);
        a=safeAdd(a,oa);b=safeAdd(b,ob);c=safeAdd(c,oc);d=safeAdd(d,od);
      }
      return [a,b,c,d];
    }
    const s = utf8Encode(str);
    return binl2hex(binlMD5(str2binl(s), s.length * 8));
  }

  const avatarUrl = $derived($currentUser?.photoURL ?? gravatarUrl($currentUser?.email ?? null));
  let avatarError = $state(false);
  $effect(() => { if ($currentUser) avatarError = false; }); // reset on user change
</script>

<!-- Icon ist immer sichtbar sobald Auth-Status bekannt ist (auch wenn nicht eingeloggt) -->
{#if $authReady}
  <div class="relative" style="display:inline-block">

    <!-- Icon-Button -->
    <button
      bind:this={buttonEl}
      onclick={toggle}
      aria-label="Benutzerprofil"
      class="text-muted dark:text-[#93b3e0] hover:bg-[#dce9f7] dark:hover:bg-[#1e3257] focus:outline-none focus:ring-4 focus:ring-[#bcd0ed] dark:focus:ring-[#2c4a7c] rounded-lg text-sm p-2.5 inline-flex items-center"
    >
      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="8" r="4"/>
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
      </svg>
    </button>

    {#if open}
      <div
        bind:this={popupEl}
        class="absolute z-50 bg-white dark:bg-[#1e3257] border border-[#bcd0ed] dark:border-[#2c4a7c] rounded-xl shadow-xl overflow-hidden"
        style="min-width: 280px; {openUpward ? 'bottom: 100%; margin-bottom: 0.5rem; left: 0;' : 'top: 100%; margin-top: 0.5rem; right: 0;'}"
      >

        {#if $currentUser}
          <!-- ── Eingeloggt: Profil ── -->
          <div class="p-4">
            <!-- Avatar + Name -->
            <div class="flex items-center gap-3 mb-4 pb-4 border-b border-[#bcd0ed] dark:border-[#2c4a7c]">
              {#if avatarUrl && !avatarError}
                <img
                  src={avatarUrl}
                  alt={displayName}
                  class="w-10 h-10 rounded-full flex-shrink-0 object-cover"
                  referrerpolicy="no-referrer"
                  onerror={() => { avatarError = true; }}
                />
              {:else}
                <div class="w-10 h-10 rounded-full bg-[#dce9f7] dark:bg-[#2c4a7c] flex items-center justify-center text-[#3a61a0] dark:text-[#bcd0ed] font-bold text-sm flex-shrink-0">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              {/if}
              <div class="overflow-hidden">
                <div class="font-semibold text-sm text-[#1e3257] dark:text-[#dce9f7] truncate">
                  {displayName}{#if $userProfile?.ShortName}&nbsp;<span class="font-normal text-[#6a96d3] dark:text-[#93b3e0]">({$userProfile.ShortName})</span>{/if}
                </div>
                <div class="text-xs text-[#6a96d3] dark:text-[#93b3e0] truncate">{$currentUser.email ?? ''}</div>
              </div>
            </div>

            <!-- Rollen -->
            {#if $userRoles.length > 0}
              <div class="mb-4 pb-4 border-b border-[#bcd0ed] dark:border-[#2c4a7c]">
                <div class="text-xs font-semibold text-[#3a61a0] dark:text-[#93b3e0] uppercase tracking-wide mb-2">Rollen</div>
                <div class="flex flex-wrap gap-1">
                  {#each $userRoles as roleId}
                    <span class="inline-block px-2 py-0.5 rounded-full bg-[#dce9f7] dark:bg-[#2c4a7c] text-[#3a61a0] dark:text-[#bcd0ed] text-xs font-medium">
                      {roleLabel(roleId)}
                    </span>
                  {/each}
                </div>
              </div>
            {/if}

            <!-- Abmelden -->
            <button
              onclick={logout}
              class="w-full text-left text-sm text-[#c0392b] dark:text-[#e87070] hover:bg-[#fce8e8] dark:hover:bg-[#3d1a1a] rounded-lg px-3 py-2 font-medium transition-colors"
            >
              Abmelden
            </button>
          </div>

        {:else}
          <!-- ── Nicht eingeloggt: Login-Formular ── -->
          <div class="p-4">
            <p class="text-sm font-semibold text-[#1e3257] dark:text-[#dce9f7] mb-0.5">Mitarbeiter-Login</p>
            <p class="text-xs text-[#3a61a0] dark:text-[#93b3e0] mb-4">Bitte anmelden um fortzufahren.</p>
            <LoginFire loginReload={true} />
          </div>
        {/if}

      </div>
    {/if}
  </div>
{/if}
