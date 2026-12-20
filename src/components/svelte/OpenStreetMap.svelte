<script lang="ts">
  import { onMount } from 'svelte';
  import "leaflet/dist/leaflet.css";
  import L from 'leaflet';
  import type { Map as LeafletMap, Marker } from 'leaflet';

  interface Props {
    view: [number, number];
    zoom: number;
    maxZoom: number;
    minZoom: number;
    marker: [number, number];
    markerPopup: string;
    markerPath: string;
  }
  let { view, zoom, maxZoom, minZoom, marker, markerPopup, markerPath }: Props = $props();

  let map: LeafletMap;
  let mark: Marker;

  onMount(async () => {
    L.Icon.Default.prototype.options.imagePath = String(markerPath);
    map = L.map('map', {
      dragging: !L.Browser.mobile,
      scrollWheelZoom: false,
    }).setView(view, zoom);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      minZoom: minZoom,
      maxZoom: maxZoom,
      attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    mark = L.marker(marker).addTo(map);
    mark.bindPopup(markerPopup);
  });
</script>

<div id="map" class="h-100 z-30"></div>

<style>  
</style>
