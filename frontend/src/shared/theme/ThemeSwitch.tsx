import { DayNightSwitch } from '../components/Switch';
import { useTheme } from './theme';
import './theme-switch.css';

export default function ThemeSwitch() {
  const { dark, setDark } = useTheme();
  return <span className="nx-theme-switch">
    <DayNightSwitch checked={dark} onChange={setDark} label="Chế độ tối" title={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} />
  </span>;
}
