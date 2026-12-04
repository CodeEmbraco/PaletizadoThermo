import Button from "@material-ui/core/Button";
import FormControl from "@material-ui/core/FormControl";
import Input from "@material-ui/core/Input";
import InputLabel from "@material-ui/core/InputLabel";
import MenuItem from "@material-ui/core/MenuItem";
import Select from "@material-ui/core/Select";
import { makeStyles } from "@material-ui/core/styles";
import React, { useEffect } from "react";
import { Print_Service } from "./printService";
import { notifyError } from "./partials/paletization/Toasts";
import { fetchQrThermoLabel } from "./utils/qrThermoLabel";
import { getRevisionLabel } from "./utils/revisionLabel";

const useStyles = makeStyles((theme) => ({
  root: {
    display: "flex",
    flexWrap: "wrap",
    "& button": {
      flexBasis: "70%",
      margin: "2%",
      backgroundColor: "rgb(0 155 74 / var(--tw-bg-opacity))",
      color: "white",
      "&:hover": {
        backgroundColor: "rgb(0 120 56 / var(--tw-bg-opacity))",
      },
    },
  },
  container: {
    display: "flex",
    flexWrap: "wrap",
  },
  formControl: {
    marginTop: "5%",
    marginBottom: "7%",
    minWidth: 140,
  },
}));

export default function PrinterComponent({ barcodeProduct }) {
  const classes = useStyles();
  const [deviceList, setDevices] = React.useState([]);
  const [printer, setPrinter] = React.useState("");

  useEffect(() => {
    if (!window.BrowserPrint?.getLocalDevices) {
      console.warn("Zebra BrowserPrint no está disponible en esta estación.");
      return;
    }

    window.BrowserPrint.getLocalDevices(
      function (devices) {
        setDevices(Array.isArray(devices?.printer) ? devices.printer : []);
      },
      (err) => {
        console.error("Error obteniendo impresoras Zebra:", err);
      }
    );
  }, []);

  const handleChange = (event) => {
    setPrinter(event.target.value);
  };

  function formatZPLDate(date) {
    let year = date.getFullYear();
    let month = (date.getMonth() + 1).toString().padStart(2, "0");
    let day = date.getDate().toString().padStart(2, "0");
    let hours = date.getHours().toString().padStart(2, "0");
    let minutes = date.getMinutes().toString().padStart(2, "0");
    let seconds = date.getSeconds().toString().padStart(2, "0");
    return `${year}${month}${day}${hours}${minutes}${seconds}`;
  }

  const handlePrintQRThermo = async () => {
    const cleanBarcode = typeof barcodeProduct === "string" ? barcodeProduct.trim() : "";
    if (!cleanBarcode || cleanBarcode === "Escanea producto" || cleanBarcode.length <= 9) {
      notifyError("Escanea un producto válido antes de imprimir la etiqueta QR Thermo.");
      return;
    }

    if (!printer) {
      notifyError("Selecciona una impresora antes de imprimir.");
      return;
    }

    try {
      const part_number = cleanBarcode.slice(0, 9);
      const revision_label = getRevisionLabel(part_number);
      const v_serialNo = cleanBarcode.slice(9);
      const currentDateZPL = formatZPLDate(new Date());

      const format_qr = await fetchQrThermoLabel(v_serialNo);
      if (!format_qr) {
        notifyError("No se pudo obtener el contenido QR Thermo para este serial.");
        return;
      }

      const networkCallResponse = `
   ^XA

    ^FO380,900^GFA,1136,1136,8,,O07FC,N01IF,N07IFC,N07IFE,N0FCF3E,N0F071F,M01E070F,M01E0707,:M01C0707,:M01E0707,M01E070F,N0E073F,N0F07FE,N0E07FC,P07F8,P01E,,:N0JFC,M01JFE,M01KF,:N0BJF,R0F,CQ07,18P07,03P07,006O0F,I0CN0F,I0F8L01F,003FEL03E,00FFE001JFE,01FFE001JFC,07FFE001JFE,1IFE001JFE,3IFEM0F,JFEM0F,JF8M07,JFN07,IFCN0F,IFO0F,FFEO0F,FF8N01F,0FO0FE,01K01JFE,E02K0JFC,FC06I01JF8,FF80CI0IF8,IF,:IF1C,IF1EI0MF,3FF1E001MF,03F1E001MF,4071E001MF,F801E001EI0F,FF00E001CI0F,FFEJ01CI07,IFJ01CI07,:IFJ01EI07,IFJ01EI0F,8FFK0EI0F,81FK0F001F,F01K0FC07E,FEL07IFE,FFDK03IFC,IF8J01IF8,JFK07FE,JFE,:1IFE,03FFE001JFE,E03FE001KF,FC07E001KF,FF80E001KF,FFEO0F,IFO07,:::87FO07,82FO07,801K03F805,83L07FC,83FK0FFE,83FK0FFE07,83FJ01F0F07,83FJ01E0F07,03FJ01C0707,:01FJ01C0707,E03J01C0707,FCK01C070F,FF8J01E070F,IFJ01E0F1F,IFK0JFE,:IFK0JFC,DFFK07IF,83F,807,801,8N07FC,8M03IF,8M07IF8,8M07IFC,8M0FC07E,N0F001F,M01EI0F,:M01EI07,::M01EI0F,:N0FI0E,:N0F8,N07F,N03FFC,N01IF,O07FFC,N041FFC,N0E007E,N0F001F,M01EI0F,M01EI07,:::M01EI0F,N0FI0F,N0F803E,N0JFE,N07IFC,N03IF8,O0FFE,P04,^FS


    ^FWR  ; Rotar todo el contenido 90 grados en sentido horario

    ^FO50,50^GB400,1100,2^FS  ; Dibuja el recuadro de 4x11 cm (400x1100 en unidades ZPL)

    ; Agrega texto en cada sección
    ^FO350,90^A0R,20,20^FD^FS

    ^FO300,450^A0R,25,25^FDPart Label^FS
    ^FO240,450^A0R,25,25^FDSerial Number^FS
    ^FO180,450^A0R,30,30^FDRevision Label^FS
    ^FO120,450^A0R,30,30^FDManufacture Date^FS

    ^FO300,700^A0R,25,25^FD${part_number}^FS
    ^FO240,700^A0R,25,25^FD${v_serialNo}^FS
    ^FO180,700^A0R,25,25^FD${revision_label}^FS
    ^FO120,700^A0R,25,25^FD${currentDateZPL}^FS

    ; Agrega el código QR en la parte derecha
    ^FO100,100^BQN,3,3
    ^FDQA,${format_qr}
    ^FS

    ^XZ
    
    `;
      Print_Service.print(printer, networkCallResponse);
    } catch (error) {
      console.error("Error al imprimir etiqueta QR Thermo:", error);
      notifyError("No se pudo imprimir la etiqueta QR Thermo.");
    }
  };

  return (
    <>
      <FormControl className={classes.formControl}>
        <InputLabel id="demo-dialog-select-label">Impresoras</InputLabel>
        <Select
          labelId="demo-dialog-select-label"
          id="demo-dialog-select"
          value={printer}
          onChange={handleChange}
          input={<Input />}
          MenuProps={{
            getContentAnchorEl: null,
            anchorOrigin: {
              vertical: "bottom",
              horizontal: "left",
            },
            transformOrigin: {
              vertical: "top",
              horizontal: "left",
            },
            PaperProps: {
              style: {
                color: "black",
              },
            },
          }}
        >
          {deviceList.map((device, indx) => (
            <MenuItem
              value={device}
              key={indx}
              style={{ color: "black" }} // Establece el color del texto en negro
            >
              {device.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <div className={classes.root}>
        <Button
          onClick={handlePrintQRThermo}
          className={
            "w-64 h-12 rounded text-base flex justify-center hover:bg-green-500"
          }
          variant="contained"
          disabled={!printer}
        >
          Imprimir QR Thermo
        </Button>
      </div>
      <div className={classes.root}></div>
    </>
  );
}
