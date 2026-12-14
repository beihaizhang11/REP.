<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { useLog } from './store'
onLaunch(() => useLog().load())
</script>
<style>
@import "./styles.css";
</style>
