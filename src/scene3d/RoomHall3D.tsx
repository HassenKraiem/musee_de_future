import { Sparkles } from '@react-three/drei'
import type { DoorIndex, Room, RoomProgress } from '../engine/types'
import { doorStates, nextDoor } from '../engine/resolve'
import { ROOM_DOORS } from './layout'
import { Door3D } from './Door3D'

interface Props {
  room: Room
  progress: RoomProgress
  openDoor: DoorIndex | null
  onOpenDoor: (door: DoorIndex) => void
}

const SUBLABELS = ['souvenirs réels', 'futur', 'futur', 'futur', 'ton futur']

export function RoomHall3D({ room, progress, openDoor, onOpenDoor }: Props) {
  const states = doorStates(progress)
  const suggested = nextDoor(progress)
  const labels = [room.intro.range.replace(/\s/g, ''), ...room.doors.map((d) => String(d.year)), '2046']

  return (
    <group>
      <Sparkles count={80} scale={[16, 6, 10]} position={[0, 3, -3]} size={3} speed={0.3} color={room.color} />
      <pointLight position={[0, 5, -2]} color={room.color} intensity={20} distance={18} />
      {ROOM_DOORS.map((d, i) => (
        <Door3D
          key={i}
          {...d}
          color={i === 0 ? '#e9ecff' : room.color}
          label={labels[i]}
          sublabel={states[i] === 'locked' ? 'verrouillée' : SUBLABELS[i]}
          state={states[i]}
          highlighted={openDoor === null && i === suggested && states[i] === 'open'}
          opened={openDoor === i}
          onClick={() => onOpenDoor(i as DoorIndex)}
        />
      ))}
    </group>
  )
}
