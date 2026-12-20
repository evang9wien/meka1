<script lang="ts">
  // Anlegen und bearbeiten eines Liedes
  import { onMount } from 'svelte';
  import axios from 'axios';
  import { Section } from 'flowbite-svelte-blocks';
  import { Label, Select, Textarea, Input, Button, GradientButton, Checkbox, MultiSelect } from 'flowbite-svelte';
  import { Card } from 'flowbite-svelte';
  import { Fileupload, Helper, Alert } from 'flowbite-svelte';
  import {
    InfoCircleOutline,
    MicrophoneOutline,
    FileMusicOutline,
    PlaySolid,
    PauseSolid,
    PlusOutline,
    TrashBinOutline,
  } from 'flowbite-svelte-icons';
  import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
  import { Spinner } from 'flowbite-svelte';
  import { Avatar, Dropdown, DropdownHeader, DropdownItem, DropdownDivider, Tooltip } from 'flowbite-svelte';

  import LoginFirebase from './auth/LoginFirebase.svelte';
  import WaitPopup from './popup/WaitPopup.svelte';
  import { openMp3, stopMp3 } from './mp3.ts';
  import { openPdf } from './pdf.ts';

  import { Modal } from 'flowbite-svelte';
  import { ExclamationCircleOutline } from 'flowbite-svelte-icons';
  import { getUrl } from './url/url.ts';

  import { comboKategorien } from './combo/combo.ts';
  import { initAuth, currentUser, authReady } from './stores/authStore.ts';
  import { initAppCheck, getDb } from './firebase/firebase.ts';
  import { getStorage, ref as stref, uploadBytes, getDownloadURL } from 'firebase/storage';
  import { doc, getDoc, setDoc, updateDoc, deleteField } from 'firebase/firestore';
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
  } from 'firebase/database';

  interface Lied {
    ID?: string;
    Titel?: string;
    Dateiname?: string;
    EG?: string;
    Kategorie?: string;
    Liedtext?: string;
    Aktiv?: string;
    PDF?: number;
    MP3?: number;
    [key: string]: unknown;
  }

  let popupModal = $state(false);
  let popupErrorModal = $state(false);
  let comboLiederEdit = $state(false);
  let responseData: unknown = $state();
  let popupSpinnerModal = $state(false);
  let popupUserAuthModal = $state(false);
  let popupSpinnerUploadModal = $state(false);
  let popupLiedGespeichert = $state(false);
  let selectedLied: string | undefined = $state();
  let loadedLied: Lied = $state({});
  let alleLieder: Array<{ name: string; value: string; ID: string }> = $state([]);
  let liedGesungen = $state(false);

  let notenPdf: File | undefined = $state();
  let liedMp3: File | undefined = $state();

  let kategorien: Array<{ value: string; name: string; Typ: string }> = $state([]);
  let kategorie: string | undefined = $state();

  let storage: ReturnType<typeof getStorage>;
  let dbFireStore: Firestore;

  let dataLoaded = $state(false);
  let roleCheckDone = $state(false);

  onMount(() => {
    console.log('onMount');
    initAuth();
  });

  // Reaktiv: sobald User eingeloggt → Daten laden (einmalig)
  $effect(() => {
    if ($currentUser && !dataLoaded) {
      dataLoaded = true;
      loadData($currentUser);
    }
  });

  const loadData = async (user: { uid: string }) => {
    console.log('User Auth');
    const app = initAppCheck();
    storage = getStorage(app);
    dbFireStore = getDb();

    // Rollencheck
    const userDoc = await getDoc(doc(dbFireStore, 'accounts', user.uid));
    console.log('User Data: ', userDoc.data());
    roleCheckDone = true;
    if (!userDoc.exists() || !userDoc.data().roles || !userDoc.data().roles.includes('liederedit')) {
      console.log('No liederedit role!');
      popupSpinnerModal = false;
      return;
    }
    comboLiederEdit = true;

    popupSpinnerModal = true;

    kategorien = comboKategorien.map((l) => ({ ...l, value: l.Typ, name: l.Typ }));
    console.log(kategorien);

    const liederGes = await getDoc(doc(dbFireStore, 'allelieder', 'gesungen'));
    const comboLieder: Array<{ name: string; value: string; ID: string }> = [];
    for (const [key, value] of Object.entries(liederGes.data() ?? {})) {
      comboLieder.push({ name: value as string, value: key, ID: key });
    }
    const liederNichtGes = await getDoc(doc(dbFireStore, 'allelieder', 'nichtgesungen'));
    const nichtcomboLieder: Array<{ name: string; value: string; ID: string }> = [];
    for (const [key, value] of Object.entries(liederNichtGes.data() ?? {})) {
      nichtcomboLieder.push({ name: value as string, value: key, ID: key });
    }

    alleLieder = comboLieder.concat(nichtcomboLieder);
    alleLieder = alleLieder.sort((a, b) => a.name.localeCompare(b.name));

    console.log('Alle Lieder: ', alleLieder);

    popupSpinnerModal = false;
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('lied_id')) {
      selectedLied = urlParams.get('lied_id') ?? undefined;
      console.log('Liedid: ', selectedLied);
      handleSelectLied();
    }
  };

  const handleSelectLied = async () => {
    window.setTimeout(async () => {
      console.log('Sel: ', selectedLied);
      if (!selectedLied) return;
      const urlParams = new URLSearchParams(window.location.search);
      urlParams.set('lied_id', selectedLied);
      window.history.replaceState({}, '', `${location.pathname}?${urlParams}`);
      popupSpinnerModal = true;
      const liedRef = doc(dbFireStore, 'lieder', selectedLied);
      const docSnap = await getDoc(liedRef);
      if (docSnap.exists()) {
        // console.log('Document data:', docSnap.data());
        loadedLied = { ...docSnap.data() };
        liedGesungen = loadedLied.Aktiv == '1';
        console.log('Lied: ', loadedLied);
        // liederAus.push(o);
        // liederauswahl = liederAus;
        // console.log('Lieder: ', liederauswahl);
      } else {
        // docSnap.data() will be undefined in this case
        console.log('Lied nicht gefunden!');
      }
      
      popupSpinnerModal = false;
    });
  };
  const handleSubmit = async () => {
    // alert('Form submited.');
    let reload = false;
    try {
      console.log('Submit: ', notenPdf, liedMp3);

      if (notenPdf && notenPdf.name && !notenPdf.name.endsWith('.pdf')) {
        alert('Noten müssen pdf sein');
        return;
      }
      if (liedMp3 && liedMp3.name && !liedMp3.name.endsWith('.mp3')) {
        alert('Lied muss mp3 sein');
        return;
      }
      // popupSpinnerUploadModal = true;
      if (!loadedLied.ID) {
        // neues Lied
        const index = (await getDoc(doc(dbFireStore, 'lieder', 'currentindex'))).data()?.index;
        console.log('Index: ', index);
        loadedLied.ID = '' + index;

        await setDoc(doc(dbFireStore, 'lieder', 'currentindex'), { index: index + 1 });

        loadedLied.Dateiname = (loadedLied.Titel ?? '').replace(/[^A-Z0-9]/gi, '_');
      }

      console.log('Loaded Lied:', loadedLied);

      loadedLied.Aktiv = liedGesungen ? '1' : '0';
      if (loadedLied.PDF == 0 || loadedLied.PDF == undefined) loadedLied.PDF = notenPdf ? 1 : 0;
      if (loadedLied.MP3 == 0 || loadedLied.MP3 == undefined) loadedLied.MP3 = liedMp3 ? 1 : 0;

      await setDoc(doc(dbFireStore, 'lieder', loadedLied.ID), loadedLied);

      const gesungenRef = doc(dbFireStore, 'allelieder', 'gesungen');
      const nichtgesungenRef = doc(dbFireStore, 'allelieder', 'nichtgesungen');
      const obj: Record<string, unknown> = {};
      obj[loadedLied.ID] = loadedLied.Titel;

      const objDel: Record<string, unknown> = {};
      objDel[loadedLied.ID] = deleteField();

      console.log('Obj: ', obj);
      if (liedGesungen) {
        await updateDoc(gesungenRef, obj);
        await updateDoc(nichtgesungenRef, objDel);
      } else {
        await updateDoc(nichtgesungenRef, obj);
        await updateDoc(gesungenRef, objDel);
      }

      if (notenPdf && notenPdf.name) {
        const notenRef = stref(storage, 'lieder/noten/' + loadedLied.Dateiname + '.pdf');
        uploadBytes(notenRef, notenPdf).then((snapshot) => {
          console.log('Uploaded Noten: ', loadedLied.Dateiname);
        });
      }
      if (liedMp3 && liedMp3.name) {
        const mp3Ref = stref(storage, 'lieder/mp3/' + loadedLied.Dateiname + '.mp3');
        uploadBytes(mp3Ref, liedMp3).then((snapshot) => {
          console.log('Uploaded MP3: ', loadedLied.Dateiname);
        });
      }
      popupLiedGespeichert=true;

      return;
    } catch (error) {
      console.error('Fehler beim Upload:', error);
      responseData = error;
      reload = false;
      popupErrorModal = true;
    }
    popupSpinnerUploadModal = false;
    if (reload) {
      window.location.reload();
    }
  };
</script>
{#if $currentUser && !popupSpinnerModal && roleCheckDone && !comboLiederEdit}
   <div class="flex justify-center p-8 ">
    <Card class="border-2 border-[#c0392b] bg-[#fce8e8] dark:bg-[#3d1a1a] content-center">
      <div class="p-8">
        <ExclamationCircleOutline class="w-16 h-16 text-[#c0392b] mx-auto mb-4" />
        <h1 class="text-xl font-bold mb-4 text-[#c0392b]">Zugriff verweigert</h1>
        <p>Du hast leider keine Berechtigung, um diese Seite zu sehen. Bitte wende dich an den Administrator.</p>
      </div>  
    </Card>
   </div>
{/if}
{#if $currentUser && !popupSpinnerModal && comboLiederEdit}
  <div class="flex justify-center mb-6">
    <Card class="lg:max-w-screen-lg md:max-w-screen-md xs:max-w-screen-xs sm:max-w-screen-sm p-4">
      <div class="w-80">
        <Select
          items={alleLieder}
          bind:value={selectedLied}
          onchange={handleSelectLied}
          placeholder="Bitte Lied auswählen ..."
        />
      </div>

      <!-- <Section name="crudcreateform"> -->
      <h2 class="mb-4 text-xl font-bold text-[#1e3257] dark:text-[#dce9f7]">Lied anlegen oder bearbeiten</h2>
      <form id="liedform" onsubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <div class="grid gap-4 sm:grid-cols-2 sm:gap-6">
          <div class="sm:col-span-2">
            <Label for="name" class="mb-2">Titel*</Label>
            <Input type="text" id="name" bind:value={loadedLied.Titel} placeholder="Name des Liedes" required />
          </div>
          <div class="w-full">
            <Checkbox bind:checked={liedGesungen}>Lied im Gottesdienst gesungen</Checkbox>
          </div>
          <div class="w-full">
            <Label for="egnummer" class="mb-2">EG-Nummer</Label>
            <Input type="text" id="egnummer" bind:value={loadedLied.EG} placeholder="Nummer im Gesangbuch" />
          </div>
          <div class="w-full">
            <Label for="kategorie" class="mb-2">Kategorie</Label>
            <Select
              id="kategorie"
              class="mt-2"
              items={kategorien}
              bind:value={loadedLied.Kategorie}
              placeholder="Kategorie"
            />
          </div>
          <div class="sm:col-span-2">
            <Label class="pb-2">Noten*</Label>
            <Fileupload id="noten" name="noten" onchange={(e: Event) => { const t = e.target as HTMLInputElement; notenPdf = t.files?.[0]; }} class="mb-2" />
            <Helper class="mb-2">Bitte die Noten als pdf Datei auswählen!</Helper>
          </div>
          <div class="sm:col-span-2">
            <Label class="pb-2">Hörprobe</Label>
            <Fileupload id="mp3" name="mp3" onchange={(e: Event) => { const t = e.target as HTMLInputElement; liedMp3 = t.files?.[0]; }} class="mb-2" />
            <Helper class="mb-2">Bitte die Hörprobe als mp3 Datei auswählen!</Helper>
          </div>
          <div class="sm:col-span-2">
            <Label for="liedtext" class="mb-2">Liedtext</Label>
            <Textarea id="liedtext" bind:value={loadedLied.Liedtext} placeholder="Liedtext" rows={6} name="liedtext" />
          </div>
          <div class="sm:col-span-2">
            <Label for="liedid" class="mb-2">Lied ID</Label>
            <div id="liedid">{loadedLied.ID}</div>
          </div>
          <div class="sm:col-span-2">
            <Label for="liedfile" class="mb-2">Lied Dateiname</Label>
            <div id="liedfile">{loadedLied.Dateiname}</div>
          </div>
          <GradientButton color="cyanToBlue" type="submit" class="w-32">Speichern</GradientButton>
        </div>
      </form>
      <!-- </Section> -->
    </Card>
  </div>
{/if}

<Modal bind:open={popupSpinnerUploadModal} size="sm" autoclose>
  <div class="text-center">
    <!-- <ExclamationCircleOutline class="mx-auto mb-4 text-gray-400 w-12 h-12 dark:text-gray-200" /> -->
    <h3 class="mb-5 text-lg font-normal text-[#3a61a0] dark:text-[#93b3e0]">Bitte warten ...</h3>
    <h3 class="mb-5 text-lg font-normal text-[#3a61a0] dark:text-[#93b3e0]">
      <Spinner color="primary" size="8" />&nbsp;Lied wird gespeichert.
    </h3>
  </div>
</Modal>

<Modal bind:open={popupErrorModal} size="xs" autoclose>
  <div class="text-center">
    <ExclamationCircleOutline class="mx-auto mb-4 text-[#93b3e0] w-12 h-12 dark:text-[#bcd0ed]" />
    <h3 class="mb-5 text-lg font-normal text-[#3a61a0] dark:text-[#93b3e0]">Fehler beim Speichern: {responseData}</h3>
    <Button color="alternative">Abbrechen</Button>
  </div>
</Modal>

<Modal bind:open={popupLiedGespeichert} size="xs" autoclose>
  <div class="text-center">
    <ExclamationCircleOutline class="mx-auto mb-4 text-[#93b3e0] w-12 h-12 dark:text-[#bcd0ed]" />
    <h3 class="mb-5 text-lg font-normal text-[#3a61a0] dark:text-[#93b3e0]">Lied wurde gespeichert</h3>
    <Button color="alternative">Schließen</Button>
  </div>
</Modal>

<LoginFirebase popupFireBaseLogin={$authReady && !$currentUser} auth={null} />
<WaitPopup {popupSpinnerModal} message="Liederdaten werden neu geladen." />
