<script lang="ts">
  // Statische Variante von Calendar.svelte: Die Termine werden zur Build-Zeit in Astro
  // geladen und als Props übergeben (kein Kalender-Abruf im Browser). Nur die
  // Prediger-Avatare werden nach der Hydration wie bisher aus Firestore ergänzt
  // (die Firestore-REST-Abfrage zur Build-Zeit wird mit 403 abgelehnt).
  import { onMount } from 'svelte';
  import { Timeline, TimelineItem } from 'flowbite-svelte';
  import PredigtAvatar from '../predigt/PredigtAvatar.svelte';
  import { resolveLocalAvatarSrc } from '../predigt/PredigtConstants.ts';
  import { predigerList, getPredigerKuerzelFromStore, initPredigerStore, type PredigerEntry } from '../stores/predigerStore.ts';
  import { initAppCheck, getDb } from '../firebase/firebase.ts';
  import type { StaticCalendarItem } from '~/utils/calendar';

  interface Props {
    items: StaticCalendarItem[];
  }
  let { items }: Props = $props();

  const kreuzSrc = resolveLocalAvatarSrc('kreuz-bunt.svg') ?? '';

  // Reaktiv: gibt Kürzel zurück — list-Parameter zwingt Svelte zur Neuauswertung
  // wenn sich $predigerList ändert
  function getKuerzelForAvatar(description: string | undefined, list: PredigerEntry[] | null): string {
    if (!description) return '';
    return getPredigerKuerzelFromStore(description);
  }

  onMount(() => {
    // Prediger-Store initialisieren (lädt Firestore "prediger")
    initAppCheck();
    initPredigerStore(getDb());
  });
</script>

<div class="flex justify-center mb-6 ml-6">
  <Timeline order="vertical">
    {#each items as item}
      <TimelineItem title={item.summary} date="">
        {#snippet orientationSlot()}
          <span class="absolute bg-primary-200 dark:bg-primary-900 -start-10 flex h-6 w-6 items-center justify-center rounded-full ring-6 ring-[#f0f5fb] dark:ring-[#111d33]">
            {#if item.summary.includes('MEKA-Classic')}
              <PredigtAvatar clazz="w-6 h-6" title="meka classic" />
            {:else if item.summary.includes('Comboprobe')}
              <PredigtAvatar clazz="w-6 h-6" title="comboprobe" />
            {:else if getKuerzelForAvatar(item.description, $predigerList)}
              <PredigtAvatar clazz="w-6 h-6" prediger={getKuerzelForAvatar(item.description, $predigerList)} />
            {:else}
              <img src={kreuzSrc} alt="Termin" class="w-5 h-5 object-contain" />
            {/if}
          </span>
        {/snippet}
        <p class="mb-4 text-base font-normal text-[#2c4a7c] dark:text-[#bcd0ed]">
          {item.startDate}
        </p>
        <p class="mb-4 text-base font-normal text-[#6a96d3] dark:text-[#6a96d3]">
          {item.description ? item.description : ''}
        </p>
      </TimelineItem>
    {:else}
      <p class="text-base font-normal text-gray-500 dark:text-gray-400">Angebot momentan pausiert</p>
    {/each}
  </Timeline>
</div>
