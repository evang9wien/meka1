<script lang="ts">
  import { onMount } from 'svelte';
  import axios from 'axios';
  import { Button, GradientButton } from 'flowbite-svelte';
  import { Label, Input } from 'flowbite-svelte';
  import { Card } from 'flowbite-svelte';
  import { Alert } from 'flowbite-svelte';
  import { InfoCircleSolid } from 'flowbite-svelte-icons';
  import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail } from 'firebase/auth';

  interface Props {
    auth: boolean;
    callback: () => void;
    popupSimpleLogin: boolean;
  }
  let { auth = $bindable(), callback, popupSimpleLogin = $bindable() }: Props = $props();

  let name = $state('');
  let password = $state('');

  let loginSucess = $state(false);
  let loginError = $state(false);

  let passwordResetMsg = $state('');

  const login = () => {
    console.log('Login');
    if (password == 'ma') {
      loginSucess = true;
      loginError = false;
      auth = true;
      popupSimpleLogin = false;
      callback();
    } else {
      loginSucess = false;
      loginError = true;
      auth = false;
    }
  };
</script>

<div class="flex justify-center">
  <Card class="mb-6 p-4">
    <h5 class="mb-2 text-2xl font-bold tracking-tight text-[#1e3257] dark:text-[#dce9f7]">Login für Mitarbeiter</h5>
    <!-- <Title>Login</Title> -->
    {#if !loginSucess}
      {#if loginError}
        <Alert color="red">
          {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
          <div class="font-medium">Login Fehler!</div>
          Passwort ist fehlerhaft.
        </Alert>
      {/if}

      <div class="mb-6">
        <Label for="default-input-p" class="block mb-2">Password</Label>
        <Input bind:value={password} id="default-input-p" type="password" placeholder="Password" />
      </div>
      <GradientButton class="mb-6" color="cyanToBlue" onclick={login}>Login</GradientButton>
      <!-- <div>
        <Button class="text-muted underline dark:text-slate-400 font-medium" on:click={resetPassword}
          >Passwort vergessen?</Button
        >
      </div> -->
    {:else}
      <Alert color="green">
        {#snippet icon()}<InfoCircleSolid class="w-4 h-4" />{/snippet}
        <div class="font-medium">Login erfolgreich!</div>
        Die Seiten im geschützen Bereich können nun geöffnet werden.
      </Alert>
    {/if}
  </Card>
</div>
