import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ExercisesView from './ExercisesView.vue'
import { db } from '../db/db'

afterEach(async () => {
  await db.exercises.clear()
})

async function mountView() {
  const wrapper = mount(ExercisesView, { global: { plugins: [createPinia()] } })
  await flushPromises()
  return wrapper
}

describe('ExercisesView', () => {
  it('renders an empty state when there are no exercises', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('No exercises yet.')
  })

  it('adds a new exercise through the form', async () => {
    const wrapper = await mountView()
    await wrapper.find('input[placeholder="Exercise name"]').setValue('Front Squat')
    await wrapper.find('input[placeholder="Muscle group (optional)"]').setValue('Legs')
    await wrapper.find('form').trigger('submit.prevent')

    // Dexie's liveQuery re-emits asynchronously outside the microtask queue that
    // flushPromises() drains, so poll until the UI catches up instead.
    await vi.waitFor(() => expect(wrapper.text()).toContain('Front Squat'))
    expect(wrapper.text()).toContain('Legs')
  })

  it('defaults the muscle group to "Other" when left blank', async () => {
    const wrapper = await mountView()
    await wrapper.find('input[placeholder="Exercise name"]').setValue('Farmer Carry')
    await wrapper.find('form').trigger('submit.prevent')

    await vi.waitFor(() => expect(wrapper.text()).toContain('Farmer Carry'))
    expect(wrapper.text()).toContain('Other')
  })

  it('deletes an existing exercise after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await db.exercises.add({ name: 'Temp Exercise', muscleGroup: 'Other' })
    const wrapper = await mountView()
    await vi.waitFor(() => expect(wrapper.text()).toContain('Temp Exercise'))

    const deleteButton = wrapper.findAll('button').find((b) => b.text() === 'Delete')
    await deleteButton?.trigger('click')

    await vi.waitFor(() => expect(wrapper.text()).not.toContain('Temp Exercise'))
    expect(confirmSpy).toHaveBeenCalled()
    confirmSpy.mockRestore()
  })

  it('does not delete an exercise when the confirmation is cancelled', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await db.exercises.add({ name: 'Temp Exercise', muscleGroup: 'Other' })
    const wrapper = await mountView()
    await vi.waitFor(() => expect(wrapper.text()).toContain('Temp Exercise'))

    const deleteButton = wrapper.findAll('button').find((b) => b.text() === 'Delete')
    await deleteButton?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Temp Exercise')
    confirmSpy.mockRestore()
  })
})
