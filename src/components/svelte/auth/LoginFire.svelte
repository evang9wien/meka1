<script lang="ts">
  import { onMount } from 'svelte';
  import axios from 'axios';
  import { Button, GradientButton } from 'flowbite-svelte';
  import { Label, Input } from 'flowbite-svelte';
  import { Alert } from 'flowbite-svelte';
  import { InfoCircleSolid } from 'flowbite-svelte-icons';
  import { initAppCheck } from "./../firebase/firebase.ts";
  
  import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, type Auth } from 'firebase/auth';

  interface Props {
    auth?: Auth | null;
    loginReload?: boolean;
  }
  const { loginReload = true }: Props = $props();

  let auth: Auth | null = $state(null);
  let name = $state('');
  let password = $state('');

  let loginSucess = $state(false);
  let loginError = $state(false);

  let passwordResetMsg = $state('');
  const resetPassword = () => {
    if (!name) {
      passwordResetMsg = 'Bitte eine Email Adresse angeben.';
      return;
    }
    if (auth == null) {
      const app = initAppCheck();
      auth = getAuth(app);
    }
    sendPasswordResetEmail(auth, name)
      .then(() => {
        passwordResetMsg = `Es wurde erfolgreich eine Email an ${name} verschickt.`;
      })
      .catch((error: { code?: string; message?: string }) => {
        const errorCode = error.code;
        const errorMessage = error.message;
        passwordResetMsg = `Beim Versenden der Email ist ein Fehler aufgetreten: ${errorMessage} (${errorCode})`;
        // ..
      });
  };

  const login = () => {
    console.log('Login');
    if (auth == null) {
      const app = initAppCheck();
      auth = getAuth(app);
    }
    signInWithEmailAndPassword(auth, name, password)
      .then((userCredential) => {
        // Signed in
        loginSucess = true;
        loginError = false;
        if (loginReload) {
          window.location.reload();
        }
        // ...
      })
      .catch((error) => {
        loginSucess = false;
        loginError = true;
      });
  };
</script>

<div class="p-6">
  {#if !loginSucess}
    {#if loginError}
      <Alert color="red" class="mb-4">
        {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
        <div class="font-medium">Login Fehler!</div>
        E-Mail oder Passwort ist fehlerhaft.
      </Alert>
    {/if}
    <div class="mb-3">
      <Label for="login-email" class="block mb-1 text-sm">E-Mail</Label>
      <Input bind:value={name} id="login-email" placeholder="name@evang9.wien" type="email" />
    </div>
    <div class="mb-4">
      <Label for="login-pw" class="block mb-1 text-sm">Passwort</Label>
      <Input bind:value={password} id="login-pw" type="password" placeholder="Passwort" />
    </div>
    <GradientButton class="w-full mb-3" color="cyanToBlue" onclick={login}>Anmelden</GradientButton>
    <div class="text-center">
      <Button color="alternative" size="xs" class="text-xs text-[#3a61a0] dark:text-[#93b3e0] underline" onclick={resetPassword}>
        Passwort vergessen?
      </Button>
    </div>
    {#if passwordResetMsg}
      <p class="mt-2 text-xs text-[#3a61a0] dark:text-[#93b3e0] text-center">{passwordResetMsg}</p>
    {/if}
  {:else}
    <Alert color="green">
      {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
      <div class="font-medium">Login erfolgreich!</div>
      Die Seiten im geschützen Bereich können nun geöffnet werden.
    </Alert>
  {/if}
</div>
