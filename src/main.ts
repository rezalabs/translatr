import { mount } from 'svelte'
import '@fontsource-variable/newsreader/standard.css'
import '@fontsource-variable/archivo/standard.css'
import './app.css'
import App from './App.svelte'

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
