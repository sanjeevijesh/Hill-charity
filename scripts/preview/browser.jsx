import {hydrateRoot} from 'react-dom/client';
import Root from './root';
const props=JSON.parse(document.getElementById('data').textContent);
hydrateRoot(document.getElementById('app'),<Root {...props}/>);
