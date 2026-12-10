import type sayToElectricSheepResolver from "src/electricSheep/mutations/sayToElectricSheep"
import { rpcMutation } from "src/core/rpc-client"

export const sayToElectricSheep =
  rpcMutation<typeof sayToElectricSheepResolver>("sayToElectricSheep")
