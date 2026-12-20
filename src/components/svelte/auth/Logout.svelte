<script lang="ts">
  import { onMount } from 'svelte';
  import { getAuth, signOut } from 'firebase/auth';
  import { initAppCheck } from "../firebase/firebase.ts";  
  import { Alert } from 'flowbite-svelte';
  import { Card } from 'flowbite-svelte';

  

  let result: string = $state('');
  onMount(async () => {
    const app = initAppCheck();
    const auth = getAuth(app);
    signOut(auth)
      .then(() => {
        // Sign-out successful.
        result = 'Logout erfolgreich';
      })
      .catch((error: unknown) => {
        // An error happened.
        result = String(error);
      });
  });
</script>

<div class="flex justify-center mb-6">
  <Card class="lg:max-w-screen-lg md:max-w-screen-md xs:max-w-screen-xs sm:max-w-screen-sm">
    <Alert color="green">
      <span class="font-medium">Logout!</span>
      <div>{result}</div>
    </Alert>
  </Card>
</div>
