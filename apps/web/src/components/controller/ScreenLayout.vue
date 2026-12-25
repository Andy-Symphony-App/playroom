<template>
  <div class="ctl-screen">
    <div class="ctl-body"><slot /></div>
    <div v-if="$slots.actions" class="ctl-actions" data-testid="action-bar"><slot name="actions" /></div>
  </div>
</template>
