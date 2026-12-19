<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <a class="skip-link" href="#main">跳到正文</a>

  <main id="main" class="app-main" tabindex="-1">
    <RouterView v-slot="{ Component, route }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </main>
</template>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.skip-link {
  @include visually-hidden;

  &:focus-visible {
    position: fixed;
    top: var(--space-3);
    left: var(--space-3);
    z-index: var(--z-toast);
    width: auto;
    height: auto;
    margin: 0;
    padding: var(--space-2) var(--space-4);
    overflow: visible;
    clip-path: none;
    background: var(--bg-paper);
    border: 1px solid var(--foil-highlight);
    border-radius: var(--radius-sm);
    color: var(--ink-primary);
  }
}

.app-main {
  min-height: 100vh;
  min-height: 100dvh;
  outline: none;
}
</style>
