<script lang="ts">
  // Anlegen und bearbeiten der Liederauswahl für den nächsten Sonntag
  import { onMount } from 'svelte';
  import { Label, Select } from 'flowbite-svelte';
  import { A, Button, Toggle } from 'flowbite-svelte';
  import { GradientButton } from 'flowbite-svelte';
  import { Card } from 'flowbite-svelte';
  import {
    InfoCircleOutline,
    FileMusicOutline,
    ListMusicOutline,
    PlusOutline,
    TrashBinOutline,
  } from 'flowbite-svelte-icons';
  import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
  import { Spinner } from 'flowbite-svelte';
  import { Avatar, Dropdown, DropdownHeader, DropdownItem, DropdownDivider, Tooltip } from 'flowbite-svelte';

  import PredigtAvatar from './predigt/PredigtAvatar.svelte';
  import { initPredigerStore, getLongNameFromStore } from './stores/predigerStore.ts';

  import { Modal } from 'flowbite-svelte';
  import { ExclamationCircleOutline } from 'flowbite-svelte-icons';
  import LoginFirebase from './auth/LoginFirebase.svelte';
  import WaitPopup from './popup/WaitPopup.svelte';
  import { getUrl } from './url/url.ts';

  import { comboReihenfolge } from './combo/combo.ts';
  import { initAuth, currentUser, userRoles, authReady } from './stores/authStore.ts';
  import { initAppCheck, getDb } from './firebase/firebase.ts';
  import { getStorage, ref as stref, getDownloadURL } from 'firebase/storage';
  import { doc, getDoc } from 'firebase/firestore';
  import type { Firestore } from 'firebase/firestore';
  import {
    getDatabase,
    set,
    ref as dbref,
    onValue,
    query,
    orderByKey,
    startAt,
    endAt,
    limitToFirst,
    off,
  } from 'firebase/database';

  import dayjs from 'dayjs';

  interface TerminItem {
    Termin: string;
    Abendmahl?: string;
    Verantwortlich?: string;
    LiedAuswahl?: Array<Record<string, unknown>>;
    name: string;
    value: string;
    [key: string]: unknown;
  }

  interface LiedEintrag {
    name: string;
    value: string;
    ID: string;
    [key: string]: unknown;
  }

  interface LiedReihenfolgeItem {
    Reihenfolge: string;
    Beschreibung?: string;
    GD_mit_Abendmahl?: string;
    GD_ohne_Abendmahl?: string;
    duplicate?: boolean;
    notvisible?: boolean;
    selectedLied?: Record<string, unknown>;
    selectedLiedID?: string;
    Liedtext?: string;
    [key: string]: unknown;
  }

  let popupModal = $state(false);
  let popupSpinnerModal = $state(false);
  let liedTextModal = $state(false);
  let liedText = $state('');
  let liedTextTitel = $state('');
  let selectedTermin: string | undefined = $state();

  let termine: TerminItem[] | undefined = $state();

  let verantwortlich: string | undefined = $state();

  // Entspricht der DB Tabelle lied_reihenfolge
  let liederReihenfolgeDBTemplate: LiedReihenfolgeItem[];
  // Entspricht der DB Tabelle lied_auswahl für das selektierte Datum
  let liederDBAuswahl: Array<Record<string, unknown>> = $state([]);
  // Entspricht den den akteuell selektierten Liedern inklusive der geladenen Liedauswahl
  let liedReihenfolgeSelected: LiedReihenfolgeItem[] = $state([]);

  let comboLieder: LiedEintrag[] = $state([]);
  const comboLiederDef = ['2', '3', '5', '6', '7', '8'];
  let alleLieder: LiedEintrag[] = $state([]);

  let storage: ReturnType<typeof getStorage> = $state()!;
  let dbFireStore: Firestore = $state()!;
  let dbRealtime: ReturnType<typeof getDatabase> = $state()!;

  let dbRealtimeOnce = $state(false);

  let showComboProben = $state(false);

  let alleTermine: TerminItem[];

  /** lied_liste_nummer → zuletzt gespieltes Datum (YYYY-MM-DD) */
  let lastPlayedMap: Map<string, string> = $state(new Map());

  const weeksAgo = (dateStr: string | undefined): string => {
    if (!dateStr) return 'vor mehr als 1 Jahr oder noch nie';
    const weeks = dayjs().diff(dayjs(dateStr), 'week');
    if (weeks > 52) return 'vor mehr als 1 Jahr oder noch nie';
    return weeks === 0 ? 'diese Woche' : weeks === 1 ? 'vor 1 Woche' : `vor ${weeks} Wochen`;
  };

  const handleLiederDBAuswahl = async () => {
    // lieder nachladen
    const liederDBAuswahlLoad: Array<Record<string, unknown>> = [];
    for (let lied of liederDBAuswahl) {
      const liedRef = doc(dbFireStore, 'lieder', lied.lied_liste_nummer as string);
      const docSnap = await getDoc(liedRef);
      if (docSnap.exists()) {
        liederDBAuswahlLoad.push({ ...lied, ...docSnap.data() });
      } else {
        console.log('No such document!');
      }
    }
    liederDBAuswahl = liederDBAuswahlLoad;
    console.log('LiederDBList Load: ', liederDBAuswahl);

    const termin = termine?.filter((t) => t.Termin == selectedTermin)[0];
    console.log('Termin:', termin);
    if (!termin) return;
    liedReihenfolgeSelected = liederReihenfolgeDBTemplate
      // GD mit oder ohne AM
      .filter((l) => l[termin.Abendmahl == '1' ? 'GD_mit_Abendmahl' : 'GD_ohne_Abendmahl'] == '1')

      // Zusammenführen der vorgegebenen Liedelemente mit den Geladenen
      .reduce(function (res: LiedReihenfolgeItem[], current) {
        // Anzahl der selben LiederElemente in der DBAuswahl
        const liederElemente = liederDBAuswahl.filter((l) => l.lied_im_GD_nummer == current.Reihenfolge);

        // console.log('Lieder pro Element: ', liederElemente);

        // es gibt noch keine Auswahl
        if (liederElemente.length == 0) {
          return res.concat([{ ...current }]);
        }

        const result = liederElemente.map((l) => ({
          ...current,
          selectedLied: l,
          ID: l.ID as string,
          selectedLiedID: l.lied_liste_nummer as string,
        }));

        return res.concat(result);
      }, []);
    //
    liederListeDuplicatesCheck();
    console.log('Lieder2Save: ', liedReihenfolgeSelected);
    console.log('Lieder geladen: ', liederDBAuswahl);
    sendEmailHrefRefresh();
  };

  let dataLoaded = $state(false);

  onMount(() => {
    console.log('FireBase');
    initAuth();
  });

  // Reaktiv: sobald User eingeloggt → Daten laden (einmalig)
  $effect(() => {
    if ($currentUser && !dataLoaded) {
      dataLoaded = true;
      loadData($currentUser);
    }
  });

  const loadData = async (_user: unknown) => {
    const app = initAppCheck();
    storage = getStorage(app);

    console.log('onMount');

    popupSpinnerModal = true;
    dbFireStore = getDb();
    initPredigerStore(dbFireStore);
    const liederGes = await getDoc(doc(dbFireStore, 'allelieder', 'gesungen'));
    comboLieder = [];
    for (const [key, value] of Object.entries(liederGes.data() ?? {})) {
      comboLieder.push({ name: value as string, value: key, ID: key });
    }
    comboLieder = comboLieder.sort((a, b) => a.name.localeCompare(b.name));

    const liederNichtGes = await getDoc(doc(dbFireStore, 'allelieder', 'nichtgesungen'));
    const nichtcomboLieder: LiedEintrag[] = [];
    for (const [key, value] of Object.entries(liederNichtGes.data() ?? {})) {
      nichtcomboLieder.push({ name: value as string, value: key, ID: key });
    }

    alleLieder = comboLieder.concat(nichtcomboLieder);
    alleLieder = alleLieder.sort((a, b) => a.name.localeCompare(b.name));

    liederReihenfolgeDBTemplate = comboReihenfolge as LiedReihenfolgeItem[];
    console.log('LiederReihenfolgeDBTemplate: ', liederReihenfolgeDBTemplate);
    dbRealtime = getDatabase(app);

    const fromDate = dayjs().subtract(4, 'weeks').format('YYYY-MM-DD');
    const toDate = dayjs().add(4, 'weeks').format('YYYY-MM-DD');

    const dbRef = query(dbref(dbRealtime, 'combo/termine'), orderByKey(), startAt(fromDate), endAt(toDate));

    // Lade Historie (letzte 52 Wochen) für "zuletzt gespielt"-Berechnung
    const historyFromDate = dayjs().subtract(52, 'weeks').format('YYYY-MM-DD');
    const historyToDate = dayjs().format('YYYY-MM-DD');
    const historyRef = query(dbref(dbRealtime, 'combo/termine'), orderByKey(), startAt(historyFromDate), endAt(historyToDate));
    onValue(historyRef, (snap) => {
      if (!snap?.val()) return;
      const newMap = new Map<string, string>();
      for (const termin of Object.values(snap.val()) as TerminItem[]) {
        if (termin.Verantwortlich === 'COM') continue;
        if (!termin.LiedAuswahl || !Array.isArray(termin.LiedAuswahl)) continue;
        for (const eintrag of termin.LiedAuswahl) {
          const id = String(eintrag.lied_liste_nummer);
          const prev = newMap.get(id);
          if (!prev || termin.Termin > prev) newMap.set(id, termin.Termin);
        }
      }
      lastPlayedMap = newMap;
    }, { onlyOnce: true });

    onValue(dbRef, async (snapshot) => {
      if (snapshot) {
        if (dbRealtimeOnce) return;
        alleTermine = Object.values(snapshot.val() ?? {}).map((t: any) => ({
          ...t,
          name: t.Termin + (t.Abendmahl == '1' ? ' (Y)' : ''),
          value: t.Termin,
        }));
        handleTermine();

        popupSpinnerModal = false;

        console.log('Listener in onMount entfernen');
        off(dbRef);
      }
    });
  };

  const handleTermine = () => {
    window.setTimeout(() => {
      popupSpinnerModal = true;
      liederDBAuswahl = [];
      if(!showComboProben) {
        termine = alleTermine.filter((t) => t.Verantwortlich != 'COM');
      } else {
        termine = alleTermine.filter((t) => t.Verantwortlich == 'COM');
      }
    
      console.log('Termine: ', termine);

      const now = dayjs().subtract(2, 'days').format('YYYY-MM-DD');

      const termin = termine?.filter((t) => new Date(t.Termin) > new Date(now))[0];
      console.log('Termin: ', termin);
      if (!termin) return;
      if (termin.LiedAuswahl) liederDBAuswahl = termin.LiedAuswahl;
      selectedTermin = termin.Termin;
      verantwortlich = termin.Verantwortlich;
      console.log('Verantwortlich: ', verantwortlich);
      console.log('LiederDBAuswahl: ', liederDBAuswahl);
      handleLiederDBAuswahl();
      popupSpinnerModal = false;
    });
  };

  const handleSelectDate = () => {
    // console.log(sel);
    isLiedSelected = false;
    popupSpinnerModal = true;
    liederDBAuswahl = [];
    console.log('Sel 00: ', selectedTermin);
    console.log('Termine: ', termine);
    window.setTimeout(() => {
      console.log('Sel: ', selectedTermin);

      const dbRefNow = query(
        dbref(dbRealtime, 'combo/termine'),
        orderByKey(),
        startAt(selectedTermin),
        limitToFirst(1)
      );
      // console.log('Temine: ', dbRef);

      onValue(dbRefNow, async (snapshot) => {
        const termin = Object.values(snapshot.val() ?? {})[0] as any;
        console.log('Termin: ', termin);
        liederDBAuswahl = termin.LiedAuswahl;
        if (!liederDBAuswahl) liederDBAuswahl = [];

        selectedTermin = termin.Termin;
        verantwortlich = termin.Verantwortlich;
        console.log('LiederDBAuswahl: ', liederDBAuswahl);
        handleLiederDBAuswahl();
        popupSpinnerModal = false;
        // Listener entfernen
        console.log('Listener in SelectDate entfernen');
        off(dbRefNow);
      });
    });
  };

  const handleSave = (_ev?: unknown, _ev1?: unknown, _ev2?: unknown) => {
    window.setTimeout(async () => {
      console.log('Lieder Selected:', liedReihenfolgeSelected);
      for (const l of liedReihenfolgeSelected) {
        // liedReihenfolgeSelected = liedReihenfolgeSelected.map(async (l) => {
        // if (l.selectedLiedID && !l.selectedLied) {
        if (l.selectedLiedID && l.selectedLiedID != '' && (!l.selectedLied || l.selectedLiedID != l.selectedLied.ID)) {
          console.log('Load Lied ', l);
          // lied muss neu geladen werden
          const liedRef = doc(dbFireStore, 'lieder', l.selectedLiedID);
          const docSnap = await getDoc(liedRef);
          if (docSnap.exists()) {
            l.selectedLied = { ...l, ...docSnap.data() };
          } else {
            console.log('No such document!');
          }

          // l.selectedLied = alleLieder.find((la) => la.ID == l.selectedLiedID);
        }
        // return l;
      }
      // .forEach((l) => delete l.selected);

      console.log('Save: ', liedReihenfolgeSelected, _ev, _ev1, _ev2);
      // workaround: force UI refresh
      liedReihenfolgeSelected = liedReihenfolgeSelected;
    });
  };

  const handleSaveDBPre = () => {
    popupModal = true;
  };

  const handleSaveDB = () => {
    console.log('Save: ', liedReihenfolgeSelected);

    let liedReihenfolgeDB = liedReihenfolgeSelected
      .filter((l) => l.selectedLied)
      .map((l) => ({
        lied_im_GD_nummer: l.Reihenfolge,
        lied_liste_nummer: l.selectedLiedID,
      }));

    console.log('DB Save: ', liedReihenfolgeDB);
    console.log('DB Save JSON: ', JSON.stringify(liedReihenfolgeDB));
    // popupSpinnerModal = true;

    set(dbref(dbRealtime, 'combo/termine/' + selectedTermin + '/LiedAuswahl'), liedReihenfolgeDB);
    sendEmailHrefRefresh();
  };

  const addLied = (lied: LiedReihenfolgeItem) => {
    console.log('Add: ', lied);
    liedReihenfolgeSelected = liedReihenfolgeSelected.reduce((res: LiedReihenfolgeItem[], current) => {
      if (lied.selectedLiedID && lied.selectedLiedID == current.selectedLiedID) {
        let toDel = { ...current };
        delete toDel.selectedLied;
        delete toDel.selectedLiedID;
        delete toDel.ID;
        return res.concat([{ ...current }, toDel]);
      } else return res.concat([current]);
    }, []);
    console.log('Dupl0: ', liedReihenfolgeSelected);
    liederListeDuplicatesCheck();
    console.log('Dupl: ', liedReihenfolgeSelected);
  };

  const removeLied = (lied: LiedReihenfolgeItem) => {
    window.setTimeout(() => {
      if (lied.duplicate)
        liedReihenfolgeSelected = liedReihenfolgeSelected.map((l) => {
          // Damit die Entfernten Duplicate auch aus der DB gelöscht werden, muss das Element mit ID in der Liste bleiben
          // Es wird ein sichtbarkeitflag gesetzt und das selectierte Lied gelöscht.
          // in l1 ist das attribute selectedLied gelöscht
          if (l == lied) {
            const { selectedLied, selectedLiedID, ...l1 } = l;
            return { ...l1, notvisible: l == lied };
          } else return l;
        });
      else {
        delete lied.selectedLied;
        delete lied.selectedLiedID;
        // workaround: force UI refresh
        liedReihenfolgeSelected = liedReihenfolgeSelected;
      }
      liederListeDuplicatesCheck();
      console.log('Dupl: ', liedReihenfolgeSelected);
    });
  };
  // Prüfung ob es vom Liedtyp (Einzug, ...) mehr als eines gibt.
  // Das ist relevant beim Löschen. Zumindest ein Element muss übrig bleiben
  const liederListeDuplicatesCheck = () => {
    liedReihenfolgeSelected.forEach((l) => {
      l.duplicate = false;
    });

    var seen = new Set();
    const duplicates = liedReihenfolgeSelected.filter(
      (item) => !item.notvisible && seen.size === seen.add(item.Reihenfolge).size
    );
    liedReihenfolgeSelected.forEach((item) => {
      if (duplicates.find((f) => f.Reihenfolge == item.Reihenfolge)) {
        item.duplicate = true;
      }
    });
    // const

    // console.log('Dupl: ', liedReihenfolgeSelected);
  };

  let sendEmailHref: string | undefined = $state();
  let isLiedSelected = $state(false);
  const sendEmailHrefRefresh = () => {
    let body = 'Liebe Combo!%0D%0A%0D%0A';
    if (liedReihenfolgeSelected)
      liedReihenfolgeSelected.forEach((item) => {
        if (!item.notvisible && item.selectedLied) {
          console.log(item);
          isLiedSelected = true;
          body = body + item.Beschreibung + ': ' + item.selectedLied.Titel + '%0D%0A';
        }
      });

    body =
      body +
      '%0D%0ADie Lieder mit Hörproben und Noten zum Üben und Ausdrucken%0D%0Afindest Du übersichtlich zusammengefasst hier:%0D%0A%0D%0Ahttps://www.evang9.wien/combo/comboliederauswahlFBpage';

    console.log('Email:', selectedTermin);
    const subject = 'Gottesdienst am ' + selectedTermin;

    sendEmailHref = 'mailto:combo@evang9.wien?subject=' + subject + '&body=' + body;

    // return href;
    // let anchor = document.createElement('a');
    // anchor.href = href;
    // anchor.target = '_blank';
    // anchor.click();
  };

  const disableEmailButton = (): boolean => {
    return !isLiedSelected;
  };

  const isComboLied = (lied: LiedReihenfolgeItem): boolean => {
    // console.log('Combolied: ', lied);
    // console.log('IsCombilied: ', comboLiederDef.includes(lied.Reihenfolge));
    // console.log('Def: ', comboLiederDef);
    return comboLiederDef.includes(lied.Reihenfolge);
  };
</script>

<!-- ═══════ ZUGRIFFSSCHUTZ ═══════ -->
{#if $currentUser && !$userRoles.includes('liederauswahledit') && !$userRoles.includes('admin') && !popupSpinnerModal}
  <div class="flex justify-center p-8">
    <Card class="border-2 border-[#c0392b] bg-[#fce8e8] dark:bg-[#3d1a1a]">
      <div class="p-8">
        <ExclamationCircleOutline class="w-16 h-16 text-[#c0392b] mx-auto mb-4" />
        <h1 class="text-xl font-bold mb-4 text-[#c0392b]">Zugriff verweigert</h1>
        <p>Diese Seite ist nur für Benutzer mit der Rolle „Liederauswahl Edit" zugänglich.</p>
      </div>
    </Card>
  </div>
{/if}

<!-- ═══════ HAUPTINHALT ═══════ -->
{#if $currentUser && ($userRoles.includes('liederauswahledit') || $userRoles.includes('admin')) && !popupSpinnerModal}
  <div class="flex justify-center mb-6">
    <Card class="lg:max-w-screen-lg md:max-w-screen-md xs:max-w-screen-xs sm:max-w-screen-sm p-4">
      <div>
        {#if termine}
          <div class="flex space-x-4 mb-6">
            {#if verantwortlich}
              {#key verantwortlich}
                <PredigtAvatar prediger={verantwortlich} />
              {/key}
            {/if}
            <div class="space-y-1 font-medium dark:text-white">
              <div>Liederauswahl bearbeiten</div>
              {#if verantwortlich}
                <div class="text-sm text-[#3a61a0] dark:text-[#93b3e0]">{getLongNameFromStore(verantwortlich)}</div>
              {/if}
            </div>
          </div>
          <Select
            class="mb-4 mr-4"
            items={termine}
            bind:value={selectedTermin}
            onchange={handleSelectDate}
            placeholder="Bitte Termin auswählen ..."
          />

          <div class="flex flex-row">
            <GradientButton class="mb-4 mr-4" color="cyanToBlue" onclick={handleSaveDBPre}
              >Liederauswahl speichern</GradientButton
            >
            <InfoCircleOutline class="mb-4 mr-4" size="xl"></InfoCircleOutline>
            <Tooltip>Für die Liederauswahl den Termin <br /> und die Lieder auswählen und speichern.</Tooltip>
            <A class="mb-4 mr-4" color="cyan" disabled={disableEmailButton()} onclick={(e) => {
                if (disableEmailButton()) {
                  e.preventDefault();
                  e.stopPropagation();
                  alert('Bitte zuerst Lieder auswählen und speichern.');
                }
              }} href={sendEmailHref}>Liederauswahl verschicken</A>
            <InfoCircleOutline class="mb-4 mr-4" size="xl"></InfoCircleOutline>
            <Tooltip
              >Es sollte sich das Email Programm öffnen mit der Liederauswahl. Vor dem Versenden kann die Email ganz
              normal bearbeitet werden. Hinweis: Falls sich im Chrome das Email Program nicht öffen, die Setting hier
              prüfen: chrome://settings/handlers (diesen String in die Adresszeile des Chomre einfügen.)</Tooltip
            >
          </div>
        {/if}
        <Toggle class="pb-4" color="teal" bind:checked={showComboProben} onclick={handleTermine}>Comboproben anzeigen</Toggle>
      </div>
      <div>
        {#if liedReihenfolgeSelected}
          <Table striped={true}>
            <TableHead>
              <TableHeadCell>Lied</TableHeadCell>
              <TableHeadCell></TableHeadCell>
              <TableHeadCell>Titel</TableHeadCell>
              <TableHeadCell>Noten</TableHeadCell>
              <TableHeadCell>Hörprobe</TableHeadCell>
            </TableHead>
            <TableBody>
              {#each liedReihenfolgeSelected as lied}
                {#if !lied.notvisible}
                  <TableBodyRow>
                    <TableBodyCell>
                      <div class="flex flex-col gap-0.5">
                        <div class="flex items-center gap-2">
                          <span>{lied.Beschreibung}</span>
                          {#if lied.selectedLied?.Liedtext}
                            <button
                              class="p-1 rounded-full text-[#93b3e0] hover:text-primary-500 hover:bg-[#dce9f7] dark:hover:bg-[#2c4a7c]/30 transition-colors"
                              title="Liedtext anzeigen"
                              onclick={() => { liedTextModal = true; liedText = lied.selectedLied?.Liedtext as string; liedTextTitel = lied.selectedLied?.Titel as string; }}
                            >
                              <ListMusicOutline size="sm" />
                            </button>
                          {/if}
                        </div>
                        {#if lied.selectedLiedID}
                          <span class="text-xs text-[#93b3e0] dark:text-[#6080a8]">
                            zuletzt gespielt: {weeksAgo(lastPlayedMap.get(String(lied.selectedLiedID)))}
                          </span>
                        {/if}
                      </div>
                    </TableBodyCell>

                    <TableBodyCell class="w-4">
                      <div class="flex flex-row">
                        <A onclick={() => addLied(lied)} pill={true} outline={true} class="p-2!">
                          <PlusOutline class="h-4 w-4" ></PlusOutline>
                        </A>
                        <A onclick={() => removeLied(lied)} pill={true} outline={true} class="p-2!" >
                          <TrashBinOutline  class="h-4 w-4" ></TrashBinOutline>
                        </A>
                      </div>
                    </TableBodyCell>
                    <TableBodyCell class="w-4">
                      <div class="w-80">
                        <Select
                          items={isComboLied(lied) ? comboLieder : alleLieder}
                          bind:value={lied.selectedLiedID}
                          onchange={handleSave}
                          placeholder="Bitte Lied auswählen ..."
                        />
                      </div>
                    </TableBodyCell>
                    <TableBodyCell class="w-4">
                      {#if lied.selectedLied && lied.selectedLied.PDF && lied.selectedLied.PDF != '0'}
                        <div class="flex flex-row">
                          {#await getDownloadURL(stref(storage, 'lieder/noten/' + lied.selectedLied.Dateiname + '.pdf'))}
                            <p>loading</p>
                          {:then url}
                            <A href={url} target="_blank">
                              <FileMusicOutline size="md" class="mr-2" />
                            </A>
                          {/await}
                        </div>
                      {/if}
                    </TableBodyCell>
                    <TableBodyCell>
                      {#if lied.selectedLied && lied.selectedLied.MP3 && lied.selectedLied.MP3 != '0'}
                        <div class="flex flex-row">
                          {#if lied.MP3 != '0'}
                            <div class="flex flex-row">
                              {#await getDownloadURL(stref(storage, 'lieder/mp3/' + lied.selectedLied.Dateiname + '.mp3'))}
                                <p>loading</p>
                              {:then url}
                                <audio controls src={url} preload="none"></audio>
                              {/await}
                            </div>
                          {/if}
                        </div>
                      {/if}
                    </TableBodyCell>
                  </TableBodyRow>
                {/if}
              {/each}
            </TableBody>
          </Table>
        {:else}
          <div>
            <!-- <Spinner color="gray" /> -->
          </div>
        {/if}
      </div>
    </Card>
  </div>
{/if}

<Modal bind:open={popupModal} size="xs" autoclose>
  <div class="text-center">
    <ExclamationCircleOutline class="mx-auto mb-4 text-[#93b3e0] w-12 h-12 dark:text-[#bcd0ed]" />
    <h3 class="mb-5 text-lg font-normal text-[#3a61a0] dark:text-[#93b3e0]">
      Soll der geänderte Liederablauf für den Gottestdienst am {selectedTermin} gespeichert werden?
    </h3>
    <Button color="green" class="me-2" onclick={handleSaveDB}>Ja, ich bin mir sicher</Button>
    <Button color="alternative">Nein, abbrechen</Button>
  </div>
</Modal>

<WaitPopup {popupSpinnerModal} message="Liederauswahl wird geladen." />
<LoginFirebase popupFireBaseLogin={$authReady && !$currentUser} auth={null} />

<!-- ═══════ LIEDTEXT-POPUP ═══════ -->
<Modal title={liedTextTitel} bind:open={liedTextModal} outsideclose size="lg">
  {#if liedText}
    <div class="bg-[#f0f5fb] dark:bg-[#1e3257] rounded-lg p-4 text-sm text-[#1e2a3a] dark:text-[#dce9f7] whitespace-pre-wrap max-h-96 overflow-y-auto border border-[#bcd0ed] dark:border-[#2c4a7c]">
      {liedText}
    </div>
  {:else}
    <p class="text-[#93b3e0] text-sm py-2">Kein Liedtext vorhanden.</p>
  {/if}
  {#snippet footer()}
    <Button color="alternative" onclick={() => (liedTextModal = false)}>Schließen</Button>
  {/snippet}
</Modal>
