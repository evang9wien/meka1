<script lang="ts">
  import { onMount } from 'svelte';
  import { GradientButton, Button, Card, Badge, Input, Label, Spinner, Alert } from 'flowbite-svelte';
  import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
  import { Modal } from 'flowbite-svelte';
  import { ExclamationCircleOutline, UserAddOutline, TrashBinOutline, CheckCircleSolid, InfoCircleSolid } from 'flowbite-svelte-icons';

  import { initAuth, currentUser, userRoles, authReady } from './stores/authStore.ts';
  import LoginFirebase from './auth/LoginFirebase.svelte';
  import WaitPopup from './popup/WaitPopup.svelte';
  import { initAppCheck, getDb } from './firebase/firebase.ts';
  import { collection, getDocs, doc, setDoc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
  import type { Firestore } from 'firebase/firestore';
  import { getAuth, sendPasswordResetEmail } from 'firebase/auth';

  // ─── Alle verfügbaren Rollen mit Beschreibung ─────────────────────────────

  const ALL_ROLES = [
    { id: 'admin',             label: 'Admin',               desc: 'Benutzerverwaltung (diese Seite)' },
    { id: 'combo',             label: 'Combo',               desc: 'Comboplan Eintragung & Liederauswahl ansehen' },
    { id: 'comboedit',         label: 'Combo Edit',          desc: 'Comboplan: Eintragung eigener Name' },
    { id: 'comboadmin',        label: 'Combo Admin',         desc: 'Comboplan: Admin-Modus (Stern setzen)' },
    { id: 'terminadmin',       label: 'Termin Admin',        desc: 'Termine anlegen & Google-Sync' },
    { id: 'combolist',         label: 'Liederliste',         desc: 'Liederliste & Liederauswahl anzeigen' },
    { id: 'liederedit',        label: 'Lieder Edit',         desc: 'Lieder anlegen & bearbeiten' },
    { id: 'liederauswahledit', label: 'Liederauswahl Edit',  desc: 'Liederauswahl für GD bearbeiten' },
    { id: 'predigtedit',       label: 'Predigt Edit',        desc: 'Predigten hochladen' },
    { id: 'kirchenservice',    label: 'Kirchenservice',      desc: 'Kirchenservice-Plan bearbeiten' },
  ];

  // ─── State ────────────────────────────────────────────────────────────────

  interface UserRecord {
    uid: string;
    email?: string;
    VName?: string;
    FName?: string;
    ShortName?: string;
    roles: string[];
    [key: string]: unknown;
  }

  let dbFireStore: Firestore;
  let users: UserRecord[] = $state([]);
  let popupSpinnerModal = $state(false);
  let dataLoaded = $state(false);

  // Rollen bearbeiten
  let editUser: UserRecord | null = $state(null);
  let editRoles: string[] = $state([]);
  let editModalOpen = $state(false);
  let saveStatus: '' | 'saving' | 'error' = $state('');

  // Neuer User
  let newModalOpen = $state(false);
  let newUid = $state('');
  let newEmail = $state('');
  let newVName = $state('');
  let newFName = $state('');
  let newRoles: string[] = $state([]);
  let newStatus: '' | 'saving' | 'ok' | 'error' | 'exists' = $state('');

  // Löschen
  let deleteUser: UserRecord | null = $state(null);
  let deleteModalOpen = $state(false);

  // Toast
  type ToastColor = 'green' | 'red';
  let toastMsg = $state('');
  let toastType: ToastColor = $state('green');
  let toastVisible = $state(false);
  let toastTimeout: ReturnType<typeof setTimeout>;

  // ─── Auth & Laden ─────────────────────────────────────────────────────────

  onMount(() => { initAuth(); });

  $effect(() => {
    if ($currentUser && !dataLoaded) {
      dataLoaded = true;
      loadData();
    }
  });

  const loadData = async () => {
    const app = initAppCheck();
    dbFireStore = getDb();
    popupSpinnerModal = true;
    await loadUsers();
    popupSpinnerModal = false;
  };

  const loadUsers = async () => {
    const snap = await getDocs(collection(dbFireStore, 'accounts'));
    users = snap.docs
      .map(d => ({ uid: d.id, ...d.data(), roles: d.data().roles ?? [] }))
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  };

  const fullName = (user: UserRecord): string =>
    [user.VName, user.FName].filter(Boolean).join(' ') || user.email || user.uid;

  // ─── Benutzer bearbeiten (Rollen + Namen) ─────────────────────────────────

  let editUid = $state('');
  let editVName = $state('');
  let editFName = $state('');
  let editEmail = $state('');
  let editShortName = $state('');

  const openEdit = (user: UserRecord) => {
    editUser = user;
    editUid = user.uid;
    editRoles = [...user.roles];
    editVName = user.VName ?? '';
    editFName = user.FName ?? '';
    editEmail = user.email ?? '';
    editShortName = user.ShortName ?? '';
    saveStatus = '';
    editModalOpen = true;
  };

  const toggleEditRole = (roleId: string) => {
    if (editRoles.includes(roleId)) {
      editRoles = editRoles.filter(r => r !== roleId);
    } else {
      editRoles = [...editRoles, roleId];
    }
  };

  const saveUser = async () => {
    if (!editUser) return;
    saveStatus = 'saving';
    const newUidTrimmed = editUid.trim();
    const data = {
      roles: editRoles,
      VName: editVName.trim(),
      FName: editFName.trim(),
      email: editEmail.trim(),
      ShortName: editShortName.trim(),
    };
    try {
      if (newUidTrimmed !== editUser.uid) {
        // UID geändert: altes Dokument löschen, neues anlegen
        await setDoc(doc(dbFireStore, 'accounts', newUidTrimmed), data);
        await deleteDoc(doc(dbFireStore, 'accounts', editUser.uid));
        users = users.map(u => u.uid === editUser?.uid
          ? { ...u, uid: newUidTrimmed, ...data }
          : u
        );
      } else {
        await updateDoc(doc(dbFireStore, 'accounts', editUser.uid), data);
        users = users.map(u => u.uid === editUser?.uid
          ? { ...u, ...data }
          : u
        );
      }
      editModalOpen = false;
      showToast(`${editVName.trim() || editEmail.trim()} gespeichert.`, 'green');
    } catch (e) {
      console.error(e);
      saveStatus = 'error';
    }
  };

  // ─── Neuen User anlegen ───────────────────────────────────────────────────

  let newShortName = $state('');

  const openNew = () => {
    newUid = '';
    newEmail = '';
    newVName = '';
    newFName = '';
    newShortName = '';
    newRoles = [];
    newStatus = '';
    newModalOpen = true;
  };

  const toggleNewRole = (roleId: string) => {
    if (newRoles.includes(roleId)) {
      newRoles = newRoles.filter(r => r !== roleId);
    } else {
      newRoles = [...newRoles, roleId];
    }
  };

  const createUser = async () => {
    newStatus = 'saving';
    try {
      const data = {
        email: newEmail.trim(),
        VName: newVName.trim(),
        FName: newFName.trim(),
        ShortName: newShortName.trim(),
        roles: newRoles,
      };
      if (newUid.trim()) {
        // Prüfen ob UID schon als Dokument existiert
        if (users.find(u => u.uid === newUid.trim())) {
          newStatus = 'exists';
          return;
        }
        // Firestore-Dokument unter der angegebenen UID anlegen
        await setDoc(doc(dbFireStore, 'accounts', newUid.trim()), data);
      } else {
        // Keine UID angegeben → auto-generierte Firestore-ID verwenden
        await addDoc(collection(dbFireStore, 'accounts'), data);
      }
      newStatus = 'ok';
      await loadUsers();
      setTimeout(() => { newModalOpen = false; }, 1000);
      showToast(`${newVName || newFName || newEmail} angelegt.`, 'green');
    } catch (e) {
      console.error(e);
      newStatus = 'error';
    }
  };

  // ─── Passwort-Reset senden ────────────────────────────────────────────────

  const sendReset = async (user: UserRecord) => {
    if (!user.email) { showToast('Keine E-Mail-Adresse hinterlegt.', 'red'); return; }
    try {
      const app = initAppCheck();
      const auth = getAuth(app);
      await sendPasswordResetEmail(auth, user.email);
      showToast(`Passwort-Reset an ${user.email} gesendet.`, 'green');
    } catch (e) {
      showToast(`Fehler: ${(e as Error).message}`, 'red');
    }
  };

  // ─── User löschen ─────────────────────────────────────────────────────────

  const openDelete = (user: UserRecord) => {
    deleteUser = user;
    deleteModalOpen = true;
  };

  const confirmDelete = async () => {
    const userToDelete = deleteUser;
    if (!userToDelete) return;
    try {
      await deleteDoc(doc(dbFireStore, 'accounts', userToDelete.uid));
      users = users.filter(u => u.uid !== userToDelete.uid);
      deleteModalOpen = false;
      showToast(`${fullName(userToDelete)} entfernt.`, 'green');
    } catch (e) {
      console.error(e);
      showToast('Fehler beim Löschen.', 'red');
      deleteModalOpen = false;
    }
  };

  // ─── Toast ────────────────────────────────────────────────────────────────

  const showToast = (msg: string, type: ToastColor = 'green') => {
    clearTimeout(toastTimeout);
    toastMsg = msg;
    toastType = type;
    toastVisible = true;
    toastTimeout = setTimeout(() => { toastVisible = false; }, 4000);
  };

  const roleLabel = (roleId: string): string => ALL_ROLES.find(r => r.id === roleId)?.label ?? roleId;
</script>

<!-- ═══════ ZUGRIFFSSCHUTZ ═══════ -->
{#if $currentUser && !$userRoles.includes('admin') && !popupSpinnerModal}
  <div class="flex justify-center p-8">
    <Card class="border-2 border-[#c0392b] bg-[#fce8e8] dark:bg-[#3d1a1a]">
      <div class="p-8">
        <ExclamationCircleOutline class="w-16 h-16 text-[#c0392b] mx-auto mb-4" />
        <h1 class="text-xl font-bold mb-4 text-[#c0392b]">Zugriff verweigert</h1>
        <p>Diese Seite ist nur für Administratoren zugänglich.</p>
      </div>
    </Card>
  </div>
{/if}

<!-- ═══════ HAUPTINHALT ═══════ -->
{#if $currentUser && $userRoles.includes('admin') && !popupSpinnerModal}
  <div class="flex justify-center mb-6">
    <Card class="lg:max-w-screen-lg md:max-w-screen-md sm:max-w-screen-sm p-4 w-full">

      <div class="flex flex-row items-center justify-between mb-6">
        <h2 class="text-[#1e3257] dark:text-[#dce9f7] font-bold text-xl">Benutzerverwaltung</h2>
        <GradientButton color="cyanToBlue" onclick={openNew}>
          <UserAddOutline class="w-4 h-4 mr-2" />
          Neuer Benutzer
        </GradientButton>
      </div>

      {#if toastVisible}
        <Alert color={toastType} class="mb-4">
          {#snippet icon()}<CheckCircleSolid class="w-4 h-4" />{/snippet}
          {toastMsg}
        </Alert>
      {/if}

      <!-- Rollentabelle Legende -->
      <details class="mb-4 text-sm text-[#3a61a0] dark:text-[#93b3e0]">
        <summary class="cursor-pointer font-medium">Rollen-Übersicht anzeigen</summary>
        <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
          {#each ALL_ROLES as role}
            <div><span class="font-semibold">{role.label}</span> — {role.desc}</div>
          {/each}
        </div>
      </details>

      <Table striped={true}>
        <TableHead>
          <TableHeadCell>Name / E-Mail</TableHeadCell>
          <TableHeadCell>Rollen</TableHeadCell>
          <TableHeadCell class="text-right">Aktionen</TableHeadCell>
        </TableHead>
        <TableBody>
          {#each users as user}
            <TableBodyRow>
              <TableBodyCell>
                <div class="font-medium text-[#1e3257] dark:text-[#dce9f7]">
                  {fullName(user)}{#if user.ShortName}&nbsp;<span class="text-[#6a96d3] font-normal">({user.ShortName})</span>{/if}
                </div>
                <div class="text-xs text-[#3a61a0]">{user.email || '—'}</div>
                <div class="text-xs text-[#6a96d3] font-mono">{user.uid}</div>
              </TableBodyCell>
              <TableBodyCell>
                <div class="flex flex-wrap gap-1">
                  {#each user.roles as roleId}
                    <Badge color="primary" class="text-xs">{roleLabel(roleId)}</Badge>
                  {/each}
                  {#if user.roles.length === 0}
                    <span class="text-[#93b3e0] text-xs italic">keine Rollen</span>
                  {/if}
                </div>
              </TableBodyCell>
              <TableBodyCell class="text-right">
                <div class="flex flex-row gap-2 justify-end">
                  <GradientButton size="xs" color="cyanToBlue" onclick={() => openEdit(user)}>
                    Edit
                  </GradientButton>
                  <Button size="xs" color="alternative" onclick={() => sendReset(user)}>
                    PW Reset
                  </Button>
                  <Button size="xs" color="red" onclick={() => openDelete(user)}>
                    <TrashBinOutline class="w-3 h-3" />
                  </Button>
                </div>
              </TableBodyCell>
            </TableBodyRow>
          {/each}
        </TableBody>
      </Table>

    </Card>
  </div>
{/if}

<!-- ═══════ MODAL: BENUTZER BEARBEITEN ═══════ -->
<Modal title="Benutzer bearbeiten" bind:open={editModalOpen} size="md">
  {#if editUser}
    <div class="mb-4">
      <Label for="edit-uid" class="mb-1 text-xs text-[#3a61a0] dark:text-[#93b3e0]">Firebase UID</Label>
      <Input
        id="edit-uid"
        bind:value={editUid}
        placeholder="Firebase UID"
        class="font-mono text-sm"
      />
    </div>

    <div class="mb-3 grid grid-cols-2 gap-3">
      <div>
        <Label for="edit-vname" class="mb-1">Vorname</Label>
        <Input id="edit-vname" bind:value={editVName} placeholder="Vorname" />
      </div>
      <div>
        <Label for="edit-fname" class="mb-1">Nachname</Label>
        <Input id="edit-fname" bind:value={editFName} placeholder="Nachname" />
      </div>
    </div>

    <div class="mb-5 grid grid-cols-2 gap-3">
      <div>
        <Label for="edit-email" class="mb-1">E-Mail</Label>
        <Input id="edit-email" type="email" bind:value={editEmail} placeholder="name@evang9.wien" />
      </div>
      <div>
        <Label for="edit-shortname" class="mb-1">ShortName</Label>
        <Input id="edit-shortname" bind:value={editShortName} placeholder="z.B. EP" />
      </div>
    </div>

    <p class="text-sm font-medium text-[#2c4a7c] dark:text-[#bcd0ed] mb-3">Rollen</p>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
      {#each ALL_ROLES as role}
        <label class="flex items-start gap-3 p-2 rounded border border-[#bcd0ed] dark:border-[#2c4a7c] cursor-pointer hover:bg-[#f0f5fb] dark:hover:bg-[#1e3257]">
          <input
            type="checkbox"
            class="mt-0.5"
            checked={editRoles.includes(role.id)}
            onchange={() => toggleEditRole(role.id)}
          />
          <div>
            <div class="font-medium text-sm text-[#1e3257] dark:text-[#dce9f7]">{role.label}</div>
            <div class="text-xs text-[#3a61a0] dark:text-[#93b3e0]">{role.desc}</div>
          </div>
        </label>
      {/each}
    </div>

    {#if saveStatus === 'error'}
      <Alert color="red" class="mb-4">
        {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
        Fehler beim Speichern. Bitte erneut versuchen.
      </Alert>
    {/if}

    <div class="flex gap-3 pt-2">
      <GradientButton color="cyanToBlue" onclick={saveUser} disabled={saveStatus === 'saving'}>
        {#if saveStatus === 'saving'}<Spinner size="4" class="mr-2" />Speichern…{:else}Speichern{/if}
      </GradientButton>
      <Button color="alternative" onclick={() => (editModalOpen = false)}>Abbrechen</Button>
    </div>
  {/if}
</Modal>

<!-- ═══════ MODAL: NEUER BENUTZER ═══════ -->
<Modal title="Neuen Benutzer anlegen" bind:open={newModalOpen} size="md">

  <!-- Schritt-für-Schritt Anleitung -->
  <div class="mb-5 p-3 bg-[#dce9f7] dark:bg-[#1e3257] rounded border border-[#bcd0ed] dark:border-[#2c4a7c] text-sm">
    <p class="font-semibold text-[#1e3257] dark:text-[#bcd0ed] mb-2">So geht's — 2 Schritte:</p>
    <ol class="list-decimal list-inside space-y-1 text-[#2c4a7c] dark:text-[#93b3e0]">
      <li>
        <strong>Firebase Console</strong> →
        <a href="https://console.firebase.google.com/" target="_blank" class="underline">Authentication → Users</a>
        → „Add user" → E-Mail &amp; Passwort eingeben → User anlegen →
        <strong>die UID kopieren</strong> (steht in der ersten Spalte der Tabelle).
      </li>
      <li>
        Hier unten die <strong>kopierte UID</strong> einfügen, Name, E-Mail und Rollen setzen → Anlegen.
      </li>
    </ol>
    <p class="mt-2 text-xs text-[#3a61a0] dark:text-[#93b3e0]">
      Der User kann sich danach sofort einloggen und hat die zugewiesenen Rollen.
      Optional: "PW Reset" senden, damit er sein Passwort selbst setzen kann.
    </p>
  </div>

  <div class="mb-3">
    <Label for="new-uid" class="mb-1">Firebase UID</Label>
    <Input
      id="new-uid"
      bind:value={newUid}
      placeholder="z.B. XyZ1a2b3c4d5e6f7g8h9"
      class="font-mono text-sm"
    />
    <p class="text-xs text-[#3a61a0] dark:text-[#93b3e0] mt-1">
      Aus Firebase Console → Authentication → Users → erste Spalte (User UID)
    </p>
  </div>

  <div class="mb-3 grid grid-cols-2 gap-3">
    <div>
      <Label for="new-vname" class="mb-1">Vorname</Label>
      <Input id="new-vname" bind:value={newVName} placeholder="Vorname" />
    </div>
    <div>
      <Label for="new-fname" class="mb-1">Nachname</Label>
      <Input id="new-fname" bind:value={newFName} placeholder="Nachname" />
    </div>
  </div>

  <div class="mb-5 grid grid-cols-2 gap-3">
    <div>
      <Label for="new-email" class="mb-1">E-Mail</Label>
      <Input id="new-email" type="email" bind:value={newEmail} placeholder="name@evang9.wien" />
    </div>
    <div>
      <Label for="new-shortname" class="mb-1">ShortName</Label>
      <Input id="new-shortname" bind:value={newShortName} placeholder="z.B. EP" />
    </div>
  </div>

  <p class="text-sm font-medium text-[#2c4a7c] dark:text-[#bcd0ed] mb-3">Rollen</p>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
    {#each ALL_ROLES as role}
      <label class="flex items-start gap-3 p-2 rounded border border-[#bcd0ed] dark:border-[#2c4a7c] cursor-pointer hover:bg-[#f0f5fb] dark:hover:bg-[#1e3257]">
        <input
          type="checkbox"
          class="mt-0.5"
          checked={newRoles.includes(role.id)}
          onchange={() => toggleNewRole(role.id)}
        />
        <div>
          <div class="font-medium text-sm text-[#1e3257] dark:text-[#dce9f7]">{role.label}</div>
          <div class="text-xs text-[#3a61a0] dark:text-[#93b3e0]">{role.desc}</div>
        </div>
      </label>
    {/each}
  </div>

  {#if newStatus === 'exists'}
    <Alert color="yellow" class="mb-3">
      {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
      Diese UID existiert bereits in der Benutzerliste.
    </Alert>
  {:else if newStatus === 'error'}
    <Alert color="red" class="mb-3">
      {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
      Fehler beim Anlegen. Bitte erneut versuchen.
    </Alert>
  {:else if newStatus === 'ok'}
    <Alert color="green" class="mb-3">
      {#snippet icon()}<CheckCircleSolid class="w-4 h-4" />{/snippet}
      Benutzer erfolgreich angelegt.
    </Alert>
  {/if}

  <div class="flex gap-3 pt-2">
    <GradientButton
      color="cyanToBlue"
      onclick={createUser}
      disabled={newStatus === 'saving' || newStatus === 'ok'}
    >
      {#if newStatus === 'saving'}<Spinner size="4" class="mr-2" />Anlegen…{:else}Anlegen{/if}
    </GradientButton>
    <Button color="alternative" onclick={() => (newModalOpen = false)}>Abbrechen</Button>
  </div>
</Modal>

<!-- ═══════ MODAL: LÖSCHEN BESTÄTIGEN ═══════ -->
<Modal bind:open={deleteModalOpen} size="xs">
  <div class="text-center">
    <ExclamationCircleOutline class="mx-auto mb-4 text-[#c0392b] w-12 h-12" />
    <h3 class="mb-3 text-lg font-semibold text-[#1e3257] dark:text-[#dce9f7]">Benutzer entfernen?</h3>
    <p class="mb-5 text-sm text-[#3a61a0] dark:text-[#93b3e0]">
      <strong>{deleteUser ? fullName(deleteUser) : ''}</strong> wird aus der Rollenverwaltung entfernt.
      Der Firebase Auth-Account bleibt erhalten und muss separat in der
      <a href="https://console.firebase.google.com/" target="_blank" class="underline">Firebase Console</a>
      gelöscht werden.
    </p>
    <div class="flex gap-3 justify-center pt-2">
      <Button color="red" onclick={confirmDelete}>Ja, entfernen</Button>
      <Button color="alternative" onclick={() => (deleteModalOpen = false)}>Abbrechen</Button>
    </div>
  </div>
</Modal>

<WaitPopup {popupSpinnerModal} message="Benutzerdaten werden geladen." />
<LoginFirebase popupFireBaseLogin={$authReady && !$currentUser} auth={null} />
