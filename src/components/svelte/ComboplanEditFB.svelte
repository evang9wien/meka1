<script lang="ts">
  import { onMount } from 'svelte';

  import { Label, Select, Toggle } from 'flowbite-svelte';
  import { Button } from 'flowbite-svelte';
  import { Tooltip, GradientButton } from 'flowbite-svelte';
  import { Checkbox } from 'flowbite-svelte';
  import { Card } from 'flowbite-svelte';

  import { InfoCircleOutline, FileMusicOutline, PlaySolid, PauseSolid } from 'flowbite-svelte-icons';
  import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
  import { Spinner } from 'flowbite-svelte';
  import { Avatar, Dropdown, DropdownHeader, DropdownItem, DropdownDivider } from 'flowbite-svelte';
  import { Modal } from 'flowbite-svelte';

  import dayjs from 'dayjs';
  import 'dayjs/locale/de';
  import TerminAdmin from './calendar/TerminAdmin.svelte';

  import WaitPopup from './popup/WaitPopup.svelte';
  import PredigtAvatar from './predigt/PredigtAvatar.svelte';
  import { initPredigerStore, getLongNameFromStore } from './stores/predigerStore.ts';
  import { getUrl } from './url/url.ts';

  import LoginFirebase from './auth/LoginFirebase.svelte';
  import { initAuth, currentUser, userRoles, authReady } from './stores/authStore.ts';
  import { ExclamationCircleOutline } from 'flowbite-svelte-icons';
  import { initAppCheck, getDb } from './firebase/firebase.ts';
  import { getDocs, collection } from 'firebase/firestore';
  import {
    getDatabase,
    set,
    ref as dbref,
    onValue,
    query,
    orderByKey,
    startAt,
    endAt,
  } from 'firebase/database';

  import emailjs, { EmailJSResponseStatus } from '@emailjs/browser';

  interface Termin {
    Termin: string;
    Abendmahl?: string | number;
    Verantwortlich?: string;
    Tasten?: string;
    Melodie?: string;
    Gitarre?: string;
    Drums?: string;
    Bass?: string;
    Beamer?: string;
    Zusatzinfo?: string;
    name: string;
    value: string;
  }

  interface Member {
    uid: string;
    name: string;
    value: string;
    ShortName?: string;
    roles?: string[];
    VName?: string;
    FName?: string;
    [key: string]: unknown;
  }

  let popupUserAuthModal = $state(false);
  let popupSpinnerModal = $state(false);
  let termine: Termin[] | undefined = $state();
  let members: Member[] | undefined = $state();
  let selectedmember: string | undefined = $state();
  let dbRealtime: ReturnType<typeof getDatabase>;

  let comboAdminModus = $state(false);

  let showComboProben = $state(false);

  let dataLoaded = $state(false);

  const loadCombo = () => {
    popupSpinnerModal = true;
    console.log('FireBase');

    const fromDate = dayjs().format('YYYY-MM-DD');

    const dbRef = query(dbref(dbRealtime, 'combo/termine'), orderByKey(), startAt(fromDate));

    onValue(dbRef, async (snapshot) => {
      if (snapshot) {
        resetSelection();
        termine = Object.values(snapshot.val() ?? {}).map((t: any) => ({
          ...t,
          name: t.Termin + (t.Abendmahl == '1' ? ' (Y)' : ''),
          value: t.Termin,
          Beamer: t.Beamer || '',
        }));
        console.log('Termine: ', $state.snapshot(termine));
        popupSpinnerModal = false;
      }
    });
  };

  onMount(() => {
    initAuth();
  });

  // Reaktiv: sobald User eingeloggt → Daten laden (einmalig)
  $effect(() => {
    if ($currentUser && !dataLoaded) {
      dataLoaded = true;
      loadData($currentUser);
    }
  });

  const loadData = async (user: unknown) => {
    const app = initAppCheck();
    initPredigerStore(getDb());
    dbRealtime = getDatabase(app);

    popupSpinnerModal = true;
    loadCombo();

    // Mitgliederliste aus accounts laden (Rolle 'combo', ShortName vorhanden)
    const dbFireStore = getDb();
    const accountsSnap = await getDocs(collection(dbFireStore, 'accounts'));
    members = accountsSnap.docs
      .map(d => ({ uid: d.id, ...d.data() } as Member))
      .filter(a => Array.isArray(a.roles) && a.roles.includes('combo') && a.ShortName)
      .map(a => ({
        ...a,
        name: [a.VName, a.FName].filter(Boolean).join(' ') + ' (' + a.ShortName + ')',
        value: a.ShortName as string,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    console.log('Mitarbeiter (aus accounts): ', $state.snapshot(members));
  };

  let formatDate = (date: string) => {
    dayjs.locale('de');
    return dayjs(date).format('dd. D.M. H:mm ');
  };

  let combo: Record<string, string[]> = $state({});

  const resetSelection = () => {
    combo.Tasten = [];
    combo.Melodie = [];
    combo.Drums = [];
    combo.Bass = [];
    combo.Beamer = [];
    combo.Gitarre = [];
  };

  const checkEntries = (newEntry: string, oldEntry: string | undefined): string => {
    console.log('newEntry: ', newEntry);
    console.log('oldEntry: ', oldEntry);
    if (!oldEntry) {
      return newEntry;
    }
    if (!oldEntry.includes(newEntry)) {
      return oldEntry + ' ' + newEntry;
    }
    // Combo Admin Modus: Select newEntry
    if (comboAdminModus) {
      // selection löschen
      if (oldEntry.includes('*' + newEntry + '*')) {
        return oldEntry.replace('*' + newEntry + '*', newEntry).trim();
      }
      // selection setzen
      return oldEntry.replace(newEntry, '*' + newEntry + '*').trim();
    }
    // remove newEntry
    return oldEntry
      .replace('*' + newEntry + '*', '')
      .replace(newEntry, '')
      .trim();
  };

  const sendEmail = async (message: string, subject: string) => {
    try {
      await emailjs.send(
        'service_rzebsaf',
        'template_d17yqvi',
        { subject: subject, message: message },
        {
          publicKey: 'jZ6lvMXTvg1PtIufC',
        }
      );
      console.log('SUCCESS!');
    } catch (err) {
      if (err instanceof EmailJSResponseStatus) {
        console.log('EMAILJS FAILED...', err);
        return;
      }

      console.log('ERROR', err);
    }
  };

  let handleSave = (_event: unknown) => {
    console.log('ComboAdminModus: ', comboAdminModus);
    // mySnackbar.open();
    let newEntries: { Termin: string; key: string; value: string }[] = [];
    Object.entries(combo).forEach(([key, values]) => {
      values.forEach((value) => {
        let data = value.split(',');
        const termin = {
          Termin: data[0],
          key: key,
          value: checkEntries(selectedmember ?? '', data[1]),
        };
        newEntries.push(termin);
      });
    });
    let name = selectedmember;

    const longName = members?.filter((m) => m.value == name)[0]?.name ?? '';

    let message = '';

    newEntries.forEach((entry) => {
      // const obj = {};
      // obj[entry.key] = entry.value;
      set(dbref(dbRealtime, 'combo/termine/' + entry.Termin + '/' + entry.key), entry.value);
      const einaus = entry.value.includes(name ?? '') ? 'EIN' : 'AUS';
      message += `${longName} hat sich am ${entry.Termin} in der Spalte ${entry.key} ${einaus}getragen !`;
      message += '\n';
    });

    // reset selected member
    selectedmember = '';

    // send email
    console.log('EMail: ', name, newEntries);

    const subject = `${longName} hat die Comboliste aktualisiert!`;

    console.log(message);
    console.log(subject);
    if (!comboAdminModus) {
      sendEmail(message, subject);
    }
  };
</script>

<!-- ═══════ ZUGRIFFSSCHUTZ ═══════ -->
{#if $authReady && $currentUser && !$userRoles.includes('comboedit') && !$userRoles.includes('comboadmin') && !$userRoles.includes('admin') && !popupSpinnerModal}
  <div class="flex justify-center p-8">
    <Card class="border-2 border-[#c0392b] bg-[#fce8e8] dark:bg-[#3d1a1a]">
      <div class="p-8">
        <ExclamationCircleOutline class="w-16 h-16 text-[#c0392b] mx-auto mb-4" />
        <h1 class="text-xl font-bold mb-4 text-[#c0392b]">Zugriff verweigert</h1>
        <p>Diese Seite ist nur für Benutzer mit der Rolle <strong>Combo Edit</strong> zugänglich.</p>
      </div>
    </Card>
  </div>
{/if}

<!-- ═══════ HAUPTINHALT ═══════ -->
{#if $currentUser && ($userRoles.includes('comboedit') || $userRoles.includes('comboadmin') || $userRoles.includes('admin')) && !popupSpinnerModal}
  <div class="flex justify-center mb-6">
    <Card class="lg:max-w-screen-lg md:max-w-screen-md xs:max-w-screen-xs sm:max-w-screen-sm p-4">
      <h2 class="text-[#1e3257] dark:text-[#dce9f7] font-bold mb-4">Comboplan Eintragung</h2>
      <div class="flex flex-row">
        <Select class="mb-4 mr-4" items={members} bind:value={selectedmember} placeholder="Bitte wähle Deinen Namen"
        ></Select>

        <GradientButton class="mb-4 mr-4" color="cyanToBlue" onclick={handleSave} disabled={!selectedmember}
          >Bestätigen</GradientButton
        >
        <InfoCircleOutline size="xl"></InfoCircleOutline><Tooltip placement="left"
          >Für eine Termineintragung den Namen und <br /> den Termin auswählen und bestätigen. <br />Zum Löschen den
          Termin nochmal auswählen <br />und bestätigen.</Tooltip
        >
      </div>
      {#if $userRoles.includes('comboadmin') || $userRoles.includes('admin')}
        <div class="flex flex-row p-4">
          Comboplan Admin-Modus:&nbsp;
          <Checkbox bind:checked={comboAdminModus} />
          <InfoCircleOutline size="xl"></InfoCircleOutline><Tooltip
            >Im Combo Admin-Modus wird bei <br />Auswahl eines schon vorhandenen Namen <br />ein Auswahl-Stern gesetzt.</Tooltip
          >
        </div>
      {/if}

      <Toggle class="pb-4" color="teal" bind:checked={showComboProben}>Comboproben anzeigen</Toggle>
      <Table striped={true}>
        <TableHead>
          <TableHeadCell>Termin</TableHeadCell>
          <TableHeadCell>Tasten</TableHeadCell>
          <TableHeadCell>Melodie</TableHeadCell>
          <TableHeadCell>Git.</TableHeadCell>
          <TableHeadCell>Drums</TableHeadCell>
          <TableHeadCell>Bass</TableHeadCell>
          <TableHeadCell>Beamer</TableHeadCell>
          <TableHeadCell>Bemerkung</TableHeadCell>
        </TableHead>

        <TableBody>
          {#each termine as termin}
            {#if showComboProben || !(termin.Verantwortlich == 'COM')}
              <TableBodyRow>
                <TableBodyCell>
                  <div class="flex flex-col place-items-center">
                    <PredigtAvatar prediger={termin.Verantwortlich} />
                    {formatDate(termin.Termin)}
                  </div>
                </TableBodyCell>
                <TableBodyCell>
                  <div class="flex flex-row">
                    <Checkbox
                      disabled={!selectedmember}
                      bind:group={combo.Tasten}
                      value={termin.Termin + ',' + termin.Tasten}
                    />
                    {termin.Tasten}
                  </div>
                </TableBodyCell>
                <TableBodyCell>
                  <div class="flex flex-row">
                    <Checkbox
                      disabled={!selectedmember}
                      bind:group={combo.Melodie}
                      value={termin.Termin + ',' + termin.Melodie}
                    />
                    {termin.Melodie}
                  </div>
                </TableBodyCell>
                <TableBodyCell>
                  <div class="flex flex-row">
                    <Checkbox
                      disabled={!selectedmember}
                      bind:group={combo.Gitarre}
                      value={termin.Termin + ',' + termin.Gitarre}
                    />
                    {termin.Gitarre}
                  </div>
                </TableBodyCell>
                <TableBodyCell>
                  <div class="flex flex-row">
                    <Checkbox
                      disabled={!selectedmember}
                      bind:group={combo.Drums}
                      value={termin.Termin + ',' + termin.Drums}
                    />
                    {termin.Drums}
                  </div>
                </TableBodyCell>
                <TableBodyCell>
                  <div class="flex flex-row">
                    <Checkbox
                      disabled={!selectedmember}
                      bind:group={combo.Bass}
                      value={termin.Termin + ',' + termin.Bass}
                    />
                    {termin.Bass}
                  </div>
                </TableBodyCell>
                <TableBodyCell>
                  <div class="flex flex-row">
                    <Checkbox
                      disabled={!selectedmember}
                      bind:group={combo.Beamer}
                      value={termin.Termin + ',' + termin.Beamer}
                    />
                    {termin.Beamer}
                  </div>
                </TableBodyCell>

                <TableBodyCell>
                  <div class="flex flex-col">
                    <div>{termin.Abendmahl == 1 ? 'Abendmahl' : ''}</div>
                    <div>{termin.Zusatzinfo}</div>
                  </div>
                </TableBodyCell>
              </TableBodyRow>
            {/if}
          {/each}
        </TableBody>
      </Table>
    
    </Card>
  </div>
{/if}
<WaitPopup {popupSpinnerModal} message="Comboplan wird neu geladen." />
<LoginFirebase popupFireBaseLogin={$authReady && !$currentUser} auth={null} />
